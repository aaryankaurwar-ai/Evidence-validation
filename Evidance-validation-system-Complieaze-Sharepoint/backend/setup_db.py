#!/usr/bin/env python3
"""
Database setup script.
Usage: python setup_db.py --admin-email admin@company.com --admin-name "Admin User"
"""
import argparse
import sys
from app import create_app, db
from app.models.user import User


def main():
    parser = argparse.ArgumentParser(description='Set up EVS database')
    parser.add_argument('--admin-email', required=True, help='Admin user email')
    parser.add_argument('--admin-name', default='Admin', help='Admin user name')
    args = parser.parse_args()

    app = create_app()

    with app.app_context():
        print("Creating database tables...")
        db.create_all()
        print("Tables created.")

        existing = User.query.filter_by(email=args.admin_email).first()
        if existing:
            print(f"Admin user {args.admin_email} already exists.")
            existing.role = 'admin'
            existing.is_active = True
            if args.admin_name:
                existing.name = args.admin_name
            db.session.commit()
            print("Updated existing user to admin.")
        else:
            admin = User(
                email=args.admin_email,
                name=args.admin_name,
                role='admin',
                is_active=True,
            )
            db.session.add(admin)
            db.session.commit()
            print(f"Admin user created: {args.admin_email}")

        print("Setup complete!")


if __name__ == '__main__':
    main()
