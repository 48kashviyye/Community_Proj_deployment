"""Run once for preview, or run a single scheduled worker alongside the API."""
import argparse
import logging
import os
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from apscheduler.schedulers.blocking import BlockingScheduler
from models import db, Animal, User, Vaccination, now
from app import create_app

log = logging.getLogger("reminders")


def run_reminders(app, preview=False, client=None):
    with app.app_context():
        zone = ZoneInfo(app.config["APP_TIMEZONE"])
        current_day = datetime.now(zone).date()
        horizon = current_day + timedelta(days=app.config["REMINDER_DAYS"])
        credentials = [os.getenv(k) for k in ("TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_FROM_NUMBER")]
        if client is None and not preview and all(credentials):
            from twilio.rest import Client
            client = Client(credentials[0], credentials[1])
        live = client is not None and not preview and bool(credentials[2])
        entries = (db.session.query(Vaccination, Animal, User)
                   .join(Animal, Animal.id == Vaccination.animal_id)
                   .join(User, User.id == Animal.owner_id)
                   .filter(Vaccination.administered_date.is_(None),
                           Vaccination.reminder_sent_at.is_(None),
                           Vaccination.due_date <= horizon,
                           User.sms_opt_in.is_(True),
                           User.phone.is_not(None))
                   .order_by(Vaccination.due_date).all())
        stats = {"eligible": len(entries), "sent": 0, "previewed": 0, "failed": 0}
        for vaccination, animal, owner in entries:
            overdue = vaccination.due_date < current_day
            timing = "was due" if overdue else "is due"
            message = (f"Livestock Tracker: {animal.name} ({animal.animal_tag}) has "
                       f"a recorded {vaccination.vaccine_name} appointment that {timing} "
                       f"on {vaccination.due_date.isoformat()}. Please confirm with your veterinarian.")
            if not live:
                # Do not mark a preview as delivered. No phone number is logged.
                log.info("[SMS preview, vaccination #%s] %s", vaccination.id, message)
                stats["previewed"] += 1
                continue
            try:
                client.messages.create(body=message, from_=credentials[2], to=owner.phone)
                vaccination.reminder_sent_at = now()
                db.session.commit()
                stats["sent"] += 1
                log.info("Submitted SMS reminder for vaccination #%s", vaccination.id)
            except Exception:
                db.session.rollback()
                stats["failed"] += 1
                log.warning("SMS failed for vaccination #%s; will retry later.", vaccination.id)
        return stats


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--once", action="store_true", help="Check reminders once and exit.")
    parser.add_argument("--preview", action="store_true", help="Never send a real SMS.")
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    app = create_app()

    def job():
        log.info("Reminder check: %s", run_reminders(app, preview=args.preview))

    job()
    if not args.once:
        scheduler = BlockingScheduler(timezone=app.config["APP_TIMEZONE"])
        scheduler.add_job(job, "interval", minutes=int(os.getenv("REMINDER_INTERVAL_MINUTES", "60")),
                          max_instances=1, coalesce=True)
        log.info("Reminder worker running. Press Ctrl+C to stop.")
        try:
            scheduler.start()
        except (KeyboardInterrupt, SystemExit):
            log.info("Reminder worker stopped.")


if __name__ == "__main__":
    main()
