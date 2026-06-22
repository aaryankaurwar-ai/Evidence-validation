import logging
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

logger = logging.getLogger(__name__)


def send_invitation_email(to_email: str, inviter_name: str, role: str, token: str,
                           frontend_url: str) -> bool:
    from flask import current_app

    mail_server = current_app.config.get("MAIL_SERVER", "smtp.office365.com")
    mail_port = int(current_app.config.get("MAIL_PORT", 587))
    mail_username = current_app.config.get("MAIL_USERNAME", "")
    mail_password = current_app.config.get("MAIL_PASSWORD", "")
    mail_sender = current_app.config.get("MAIL_SENDER", "ketki.bhale@dataeaze.io")

    if not mail_username or not mail_password:
        logger.error("MAIL_USERNAME or MAIL_PASSWORD not configured.")
        return False

    accept_url = f"{frontend_url}/accept-invitation?token={token}"

    html_body = f"""
<html>
<body style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;background:#f8fafc;">
  <div style="background:#1B4B8A;padding:32px 40px;border-radius:12px 12px 0 0;text-align:center;">
    <h1 style="color:white;margin:0;font-size:22px;font-weight:700;">Evidence Validation System</h1>
    <p style="color:#93C5FD;margin:6px 0 0;font-size:14px;">Audit Evidence Validation Platform</p>
  </div>
  <div style="background:white;padding:32px 40px;border-radius:0 0 12px 12px;
              box-shadow:0 4px 6px rgba(0,0,0,0.07);">
    <h2 style="color:#1E293B;font-size:20px;margin-top:0;">You've been invited!</h2>
    <p style="color:#475569;line-height:1.6;">
      <strong>{inviter_name}</strong> has invited you to join the
      <strong>Evidence Validation System</strong> as a
      <span style="background:#EFF6FF;color:#1B4B8A;padding:2px 8px;border-radius:4px;
                   font-weight:600;">{role.capitalize()}</span>.
    </p>
    <p style="color:#475569;line-height:1.6;">
      Click the button below to activate your account and get started.
    </p>
    <div style="text-align:center;margin:32px 0;">
      <a href="{accept_url}"
         style="background:#1B4B8A;color:white;padding:14px 32px;text-decoration:none;
                border-radius:8px;font-weight:600;font-size:15px;display:inline-block;">
        Accept Invitation
      </a>
    </div>
    <hr style="border:none;border-top:1px solid #E2E8F0;margin:24px 0;" />
    <p style="color:#94A3B8;font-size:12px;line-height:1.6;margin:0;">
      This invitation expires in <strong>7 days</strong>.<br/>
      If you cannot click the button, copy this link:<br/>
      <a href="{accept_url}" style="color:#1B4B8A;word-break:break-all;">{accept_url}</a>
    </p>
  </div>
</body>
</html>
"""

    msg = MIMEMultipart("alternative")
    msg["Subject"] = f"You're invited to Evidence Validation System — {inviter_name}"
    msg["From"] = mail_sender
    msg["To"] = to_email
    msg.attach(MIMEText(html_body, "html"))

    try:
        with smtplib.SMTP(mail_server, mail_port, timeout=20) as smtp:
            smtp.ehlo()
            smtp.starttls()
            smtp.ehlo()
            smtp.login(mail_username, mail_password)
            smtp.sendmail(mail_sender, to_email, msg.as_string())
        logger.info(f"Invitation email sent to {to_email} via {mail_server}")
        return True
    except smtplib.SMTPAuthenticationError as e:
        logger.error(f"SMTP authentication failed: {e}")
        return False
    except Exception as e:
        logger.error(f"Failed to send email to {to_email}: {e}")
        return False
