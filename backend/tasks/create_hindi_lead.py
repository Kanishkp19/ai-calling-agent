import asyncio
import sys
import os
import uuid

# Add backend directory to sys.path so we can import modules
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from database import AsyncSessionLocal
from models import Tenant, Persona, Campaign, Lead, User
from sqlalchemy import select

async def main():
    async with AsyncSessionLocal() as db:
        # 1. Fetch or create a default tenant & user
        result = await db.execute(select(Tenant))
        tenant = result.scalars().first()
        if not tenant:
            tenant = Tenant(
                id=uuid.uuid4(),
                name="WebCraft Studios",
                slug="webcraft",
                plan="free",
                is_active=True,
            )
            db.add(tenant)
            await db.flush()
            print(f"Created default tenant: {tenant.id}")
        else:
            print(f"Using existing tenant: {tenant.id}")

        result = await db.execute(select(User).where(User.tenant_id == tenant.id))
        user = result.scalars().first()
        if not user:
            user = User(
                id=uuid.uuid4(),
                tenant_id=tenant.id,
                email="admin@webcraft.com",
                full_name="WebCraft Admin",
                role="admin",
            )
            db.add(user)
            await db.flush()
            print(f"Created default user: {user.id}")
        else:
            print(f"Using existing user: {user.id}")

        # 2. Create the Hindi Persona
        result = await db.execute(select(Persona).where(Persona.voice_id == "hi-IN-Wavenet-A"))
        persona = result.scalars().first()
        if not persona:
            persona = Persona(
                id=uuid.uuid4(),
                tenant_id=tenant.id,
                name="अमित (Amit)",
                voice_id="hi-IN-Wavenet-A",
                company_name="वेबक्राफ्ट स्टूडियोज (WebCraft Studios)",
                services=["वेबसाइट डिज़ाइन", "वेबसाइट डेवलपमेंट", "गूगल सर्च ऑप्टिमाइज़ेशन"],
                pricing_range="सभी बजटों के लिए हमारे पास लचीले पैकेज हैं",
                opening_line="नमस्ते, क्या मैं राज किराना स्टोर के मालिक से बात कर रहा हूँ? मैं वेबक्राफ्ट स्टूडियोज से अमित बोल रहा हूँ।",
                pitch_points=[
                    "हम आपके स्टोर के लिए सुंदर और मोबाइल-फ्रेंडली वेबसाइट बनाते हैं।",
                    "वेबसाइट होने से दिल्ली के लोग आपको आसानी से गूगल मैप्स और सर्च पर ढूंढ पाएंगे।",
                    "हम आपका पूरा बिज़नेस ऑनलाइन लाने में मदद करते हैं।"
                ],
                objections={
                    "मुझे वेबसाइट की क्या ज़रूरत है?": "सर, आज के समय में अधिकतर ग्राहक किसी भी दुकान पर जाने से पहले ऑनलाइन सर्च करते हैं। वेबसाइट होने से आपके नए ग्राहक बढ़ेंगे।",
                    "बजट कम है": "हम बहुत ही किफ़ायती दामों पर वेबसाइट बनाते हैं और हमारे पास आसान किस्तों (EMIs) का विकल्प भी है।"
                },
                is_default=False,
            )
            db.add(persona)
            await db.flush()
            print(f"Created Hindi Persona: {persona.id}")
        else:
            print(f"Using existing Hindi Persona: {persona.id}")

        # 3. Create the Hindi Campaign
        campaign = Campaign(
            id=uuid.uuid4(),
            tenant_id=tenant.id,
            persona_id=persona.id,
            name="Hindi Local Business Campaign",
            industry="Retail & Kirana",
            city="Delhi",
            status="draft",
        )
        db.add(campaign)
        await db.flush()
        print(f"Created Hindi Campaign: {campaign.id}")

        # 4. Create the Lead
        lead = Lead(
            id=uuid.uuid4(),
            campaign_id=campaign.id,
            tenant_id=tenant.id,
            business_name="राज किराना स्टोर (Raj Kirana Store)",
            phone="+919999999999",
            city="Delhi",
            category="Grocery Store",
            status="pending",
        )
        db.add(lead)
        await db.commit()
        print(f"Created Lead: {lead.id} under Hindi Campaign.")
        
        print("\nHindi Lead seeding completed successfully!")
        print(f"Lead ID: {lead.id}")
        print(f"Campaign ID: {campaign.id}")

if __name__ == "__main__":
    asyncio.run(main())
