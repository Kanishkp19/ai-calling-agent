from celery import Celery
from config import settings

celery_app = Celery(
    "voiceleads",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL,
    include=["tasks.call_tasks", "tasks.analysis_tasks", "tasks.extract_tasks"],
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="Asia/Kolkata",
    enable_utc=True,
    task_acks_late=True,       # Only ack after task completes — prevents lost tasks
    worker_prefetch_multiplier=1,
    task_routes={
        "tasks.call_tasks.*": {"queue": "calls"},
        "tasks.analysis_tasks.*": {"queue": "analysis"},
        "tasks.extract_tasks.*": {"queue": "extract"},
    },
    # Campaign scheduler: check every 60 seconds for leads to call
    beat_schedule={
        "campaign-scheduler": {
            "task": "tasks.call_tasks.run_campaign_scheduler",
            "schedule": 60.0,
        }
    },
)
