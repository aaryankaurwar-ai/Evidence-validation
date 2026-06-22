import uuid
from datetime import datetime, timezone
from app import db


class ValidationResult(db.Model):
    __tablename__ = 'validation_results'

    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    session_id = db.Column(db.String(36), db.ForeignKey('upload_sessions.id', ondelete='CASCADE'), nullable=False)
    rcm_row_id = db.Column(db.String(36), db.ForeignKey('rcm_rows.id', ondelete='CASCADE'), nullable=False)
    effective_link_used = db.Column(db.Text)
    evidence_content_extracted = db.Column(db.Text)
    ai_prompt_sent = db.Column(db.Text)
    ai_response_raw = db.Column(db.Text)
    match_status = db.Column(db.String(50))
    match_score = db.Column(db.Float)
    reasoning = db.Column(db.Text)
    key_findings = db.Column(db.JSON)
    matched_elements = db.Column(db.Text)
    missing_elements = db.Column(db.Text)
    extra_elements = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    def to_dict(self):
        return {
            'id': self.id,
            'session_id': self.session_id,
            'rcm_row_id': self.rcm_row_id,
            'effective_link_used': self.effective_link_used,
            'match_status': self.match_status,
            'match_score': self.match_score,
            'reasoning': self.reasoning,
            'key_findings': self.key_findings,
            'matched_elements': self.matched_elements,
            'missing_elements': self.missing_elements,
            'extra_elements': self.extra_elements,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }
