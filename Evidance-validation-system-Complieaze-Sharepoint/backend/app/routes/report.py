import logging
from datetime import datetime
from flask import Blueprint, send_file, jsonify
from flask_jwt_extended import jwt_required
import io

from app.models.upload_session import UploadSession
from app.models.rcm_row import RcmRow
from app.services.pdf_generator import generate_pdf_report
from app.utils.decorators import owns_session_or_admin

report_bp = Blueprint('report', __name__)
logger = logging.getLogger(__name__)


@report_bp.route('/sessions/<session_id>/pdf', methods=['GET'])
@owns_session_or_admin()
def download_pdf(session_id):
    session = UploadSession.query.get_or_404(session_id)

    if session.status != 'completed':
        return jsonify({'error': 'Report only available for completed sessions'}), 400

    rows = RcmRow.query.filter_by(session_id=session_id).order_by(RcmRow.row_number).all()

    try:
        pdf_bytes = generate_pdf_report(session, rows)
    except Exception as e:
        logger.error(f"PDF generation failed for session {session_id}: {e}")
        return jsonify({'error': f'PDF generation failed: {str(e)}'}), 500

    date_str = datetime.now().strftime('%Y%m%d')
    original = session.original_filename.replace('.xlsx', '').replace(' ', '_')
    filename = f"EVS_Report_{original}_{date_str}.pdf"

    return send_file(
        io.BytesIO(pdf_bytes),
        mimetype='application/pdf',
        as_attachment=True,
        download_name=filename,
    )
