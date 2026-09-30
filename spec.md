# Product Bible

## Overview
A web app that stores product information (pictures, details, stickers,
bottle info, formulas) and controls who can see it. Access is role-based
and time-limited, so sensitive data like formulas is only visible to
approved people for a short window.

## V1 Goal
Admin can manage products and users. QA and Laboratory can request
access to a product, get approved by Admin, verify with an OTP, and view
only their role's data for 1 hour.

## Roles
### Admin
- Uploads product pictures and all product details
- Creates, edits, and deactivates users
- Approves or rejects access requests

### QA
- Requests access to a product
- Can view only: stickers, bottle information

### Laboratory
- Requests access to a product
- Can view only: formulas

## Access Request Flow (QA and Laboratory)
1. User selects a product and submits an access request
2. Admin sees the request and accepts or rejects it
3. If rejected: user is notified, no access
4. If accepted: user receives an OTP
5. User enters the OTP to unlock the product
6. Access lasts 1 hour, then the view closes automatically
7. To view again, the user must submit a new request

## MVP Features
- Login and user management (Admin)
- Product upload and editing (Admin)
- Access request, approve/reject (Admin)
- OTP verification
- Role-limited product view with 1 hour timer

## Not Building Yet
- Notifications beyond the basics
- Product version history
- Analytics dashboards
- Mobile app

## Data Model
- **User:** id, name, email, role (admin/qa/lab), active
- **Product:** id, name, details, created_by
- **ProductImage:** id, product_id, type (sticker/bottle/other), url
- **Formula:** id, product_id, content
- **AccessRequest:** id, user_id, product_id, status
  (pending/approved/rejected), decided_by, decided_at
- **AccessGrant:** id, request_id, otp_hash, otp_expires_at,
  verified_at, expires_at (verified_at + 1 hour)
- **AuditLog:** id, user_id, product_id, action, timestamp

## Constraints
- Free tier services only
- No new dependencies without asking

## Security Rules
- Role limits are enforced on the server, never only in the UI
- The 1 hour expiry is checked on the server on every request
- QA can never receive formula data, even in API responses
- OTP is stored hashed, expires quickly, single use, max attempts
- Every view, request, and decision is written to the AuditLog

## Build Order
1. Project setup, login, roles
2. Admin: user management
3. Admin: product upload
4. QA/Lab: access request
5. Admin: approve/reject
6. OTP and 1 hour access window
7. Role-limited product view and auto-close
8. Audit log