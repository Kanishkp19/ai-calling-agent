# Voice Calling Agent (CallAgent) Architecture & Data Flow

This document details the real-time, low-latency voice pipeline driving the conversational intelligence of the outbound agent system.

---

## 1. Overview & Lifecycle

The voice agent is orchestrated by the [CallAgent](file:///Users/kanishk_pandey/Desktop/ai-callig%20/backend/services/agent.py#L45) class. A dedicated, stateful `CallAgent` instance is instantiated in memory for every active call. Its primary job is to coordinate audio streaming, speech-to-text conversion, language model response generation, text-to-speech synthesis, and call persistence.

The agent's life cycle transitions through five stages:
```
[ Connect STT ] ──> [ Greet ] ──> [ Converse (Loop) ] ──> [ Score Call ] ──> [ Cleanup & Sync ]
```

1. **Connect STT**: Opens a persistent websocket connection to Deepgram's streaming API.
2. **Greet**: Speaks the configured Campaign opening line as soon as the media stream starts (after capturing the telephony stream session ID).
3. **Converse**: Enters a bi-directional speech loop, receiving raw audio, running transcription, streaming responses, and playing generated speech.
4. **Score Call**: Once the call hangs up, the agent aggregates the chat history into a complete transcript and queries Gemini 2.5 Flash to score the lead.
5. **Cleanup & Sync**: Closes all active connections, updates DB records, and triggers external syncs (HubSpot, Slack).

---

## 2. Real-Time Data Pipeline Diagram

To maintain a natural human conversation flow, the agent uses a **concurrent streaming architecture** instead of a sequential *Speech-to-Text -> LLM -> Text-to-Speech* pipeline. This reduces response latency from 3–6 seconds down to **~750ms – 1.2s** for the first word spoken.

Below is the visual blueprint of the voice data flow:

![Voice Agent Architecture Flow](./voice_agent_architecture.svg)

### How the Pipeline Achieves Low Latency:
1. **Aggressive Endpointing**: Deepgram is configured with `endpointing=150`. If the prospect is silent for `150ms`, Deepgram fires `is_final` immediately, indicating they have finished speaking.
2. **Token Streaming**: Gemini streams tokens as they are generated. We do not wait for the complete response.
3. **Sentence Boundaries**: The agent's generator searches for sentence boundaries (`.`, `!`, `?`). As soon as a full sentence is formed, it is pushed to a TTS pipeline queue.
4. **Concurrent TTS & Playback**: The agent starts synthesizing the *first* sentence while the LLM is still generating the *second* and *third* sentences. The synthesized audio is streamed back to the prospect without any batching delay.

---

## 3. Data Flow Sequence Diagram

The diagram below details the step-by-step telemetry, data transformation, and control flow for a voice turn:

```mermaid
sequenceDiagram
    autonumber
    participant Prospect as Prospect (Phone)
    participant Tel as Telephony Webhook & WS
    participant Agent as CallAgent (FastAPI Backend)
    participant STT as Deepgram Nova-2 (WebSocket)
    participant LLM as Gemini 2.5 Flash API
    participant TTS as TTS Engine (gTTS/Aoede/ElevenLabs)

    Note over Prospect, Tel: Outbound Call Answers
    Tel->>Agent: WS Connect (wss://backend/webhooks/ws/call/xyz)
    Tel->>Agent: Event: 'start' { streamSid: "str_123" }
    Agent->>Agent: Store streamSid
    Agent->>Agent: Spawn background Task: agent.greet()
    Agent->>TTS: synthesize(Opening Greeting)
    TTS-->>Agent: Raw mulaw Audio bytes
    Agent->>Tel: Event: 'media' { payload: base64(audio) }
    Tel->>Prospect: Audio Played (Greeting)

    Note over Prospect, Agent: Conversations Loop
    Prospect->>Tel: Speaks ("Yes, I am the owner.")
    Tel->>Agent: Event: 'media' { payload: base64(audio_chunk) }
    Agent->>STT: Binary Stream (raw mulaw bytes)
    Note over STT: 150ms Silence detected (Endpointing)
    STT-->>Agent: Event: 'Results' { transcript: "Yes, I am the owner." }

    Note over Agent: Trigger Streaming Reply Task
    Agent->>Agent: Cancel any pending reply tasks (Barge-in check)
    Agent->>Agent: Save Turn to DB: Prospect: "Yes, I am the owner."
    Agent->>LLM: send_message_async("Yes, I am the owner.", stream=True)
    
    par LLM Stream to Queue
        LLM-->>Agent: Yields "Sure."
        LLM-->>Agent: Yields " I can help you with that."
        Agent->>Agent: Merge into sentence: "Sure. I can help you with that."
        Agent->>Agent: Push sentence to queue
    and Queue to TTS & Playback
        Agent->>Agent: Pull sentence from queue
        Agent->>TTS: synthesize("Sure. I can help you with that.")
        TTS-->>Agent: 8kHz mulaw audio bytes
        Agent->>Tel: Event: 'media' { payload: base64(audio) }
        Tel->>Prospect: Speaks Response
    end

    Note over Agent: End of turn
    Agent->>Agent: Append turn to chat history
    Agent->>Agent: Save Turn to DB: Agent: "Sure. I can help you with that."
```

---

## 4. Crucial Conversation Control Logic & Reliability Fixes

### A. Speaking Lock (State Mutex)
To eliminate feedback loops where the agent's own voice echoes back over the phone line and triggers a false barge-in interruption:
* The stateful `self._speaking` property is toggled to `True` during active audio synthesis or playback.
* While `self._speaking` is `True`, any incoming Speech-to-Text transcript events inside [handle_transcript](file:///Users/kanishk_pandey/Desktop/ai-callig%20/backend/services/agent.py#L89) are ignored.
* The microphone is unlocked (`self._speaking = False`) only after the agent's speech turn finishes completely.

### B. Outbound Audio Packet Pacing (Clocked Queue)
Telephony networks expect a rhythmic stream of audio bytes. Dumping massive audio payloads into the connection overflows the carrier buffer, while processing delays starve it, leading to clicks, glitches, and timeouts:
* The system utilizes an `asyncio.Queue` worker task (`audio_sender_loop`) inside the WebSocket router.
* All generated speech payloads are queued sequentially.
* The worker chops the audio data into exact **160-byte fragments** (equivalent to a 20ms chunk at 8kHz mulaw) and drips them into the WebSocket every **20 milliseconds** (`await asyncio.sleep(0.02)`), maintaining a perfect clocked pace.

### C. Clause & Word-Count Chunking
Waiting for the LLM to write a complete sentence boundary before starting TTS adds significant delays for longer sentences. The system mitigates this by:
* Splitting on **clause boundaries** (commas `,`, semicolons `;`, and dashes `—` in addition to `.!?`).
* Applying a **word-count override**: If the LLM generates 7 words without any punctuation, it forces a split and ships those words to the TTS queue immediately. The user hears the first half of the thought while the second half is still generating.

### D. LLM Context Caching
To reduce Gemini's Time-to-First-Token (TTFT) on campaigns with very large system scripts and persona rebuttals:
* The system checks the token count of the prompt context. If it exceeds Gemini's minimum cached context limit (32,768 tokens), the system generates an explicit cached content resource with a 15-minute TTL.
* Subsequent chat turns reference the cached content ID, bypassing re-tokenization on Google's servers.

### E. Structural Prompt Optimization
To prevent Gemini from writing long, polite introductory phrases that delay responses:
* A strict instruction is embedded in the system prompt rules: `ALWAYS start your response with a short, punchy opening phrase under 5 words (e.g. "Sure," "Got it," "Absolutely," "No problem") before expanding.`
* These 1-2 tokens are generated and synthesized in under 100ms, providing instant audio playback to the prospect.

### F. Deepgram Endpointing
* The silent pause threshold is set to **300ms** (up from 150ms) to allow prospects to naturally pause, take a breath, or complete clauses without being cut off.

---

## 5. Technical Stack & Component Mapping

* **State Manager**: [CallAgent](file:///Users/kanishk_pandey/Desktop/ai-callig%20/backend/services/agent.py#L45) in `agent.py`. Stores the call history list, `ws_send` callback, and state properties (`self.is_active`, `self._speaking`).
* **STT Connector**: [DeepgramStream](file:///Users/kanishk_pandey/Desktop/ai-callig%20/backend/services/stt.py#L18) in `stt.py`. Manages a secure websocket connection `wss://api.deepgram.com/v1/listen` utilizing the `nova-2` model customized for Indian English (`en-IN`) and optimized for telephony (8kHz sample rate, mulaw format).
* **LLM Caller**: [get_response_stream](file:///Users/kanishk_pandey/Desktop/ai-callig%20/backend/services/llm.py#L17) in `llm.py`. Calls Google's Gemini SDK asynchronously, passing the system prompt built from the prospect's website issues and selected persona.
* **TTS Converter**: [synthesize](file:///Users/kanishk_pandey/Desktop/ai-callig%20/backend/services/tts.py#L28) and [sentence_stream](file:///Users/kanishk_pandey/Desktop/ai-callig%20/backend/services/tts.py#L46) in `tts.py`. Converts text to 8kHz mulaw bytes. It supports multiple adapters:
  * `gtts`: Replaced with local in-process **Kokoro-82M** model. Synthesizes high-fidelity speech offline, downsampling float32 24kHz outputs to 8kHz mulaw bytes.
  * `gemini`: Custom Gemini 2.5 Flash TTS (`gemini-2.5-flash-preview-tts`), resampled from 24kHz PCM to 8kHz mulaw.
  * `elevenlabs`: High-fidelity ElevenLabs voice synthesis using `eleven_turbo_v2_5`.
  * `kokoro`: Local self-hosted REST API fallback.
