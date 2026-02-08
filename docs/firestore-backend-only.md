# Firestore Backend-Only Architecture

## Overview

Firestore in this project is configured as **backend-only**, meaning all database operations must go through the backend API service (`services/api`). Direct client access is completely blocked.

## Why Backend-Only?

### No-Login Mode Support
The app supports a **no-login mode** where users can interact without authentication. This presents security challenges:

- **No user identity**: Without authentication, we can't use Firebase Auth rules to scope data access
- **No security context**: Security rules can't verify "who" is making the request
- **Abuse prevention**: Open client access would allow anyone to read/write/delete any data
- **Rate limiting**: Backend can implement rate limiting and abuse detection
- **Business logic**: Complex validation and data processing happens server-side

### Security Rules

The `firestore.rules` file enforces this architecture:

```
match /{document=**} {
  allow read, write: if false;
}
```

This denies **all** client-side access. Any attempt to read or write from the Flutter app will fail.

## Architecture Flow

```
Flutter App (Client)
    ↓
    HTTP Request
    ↓
Backend API (services/api)
    ↓
    firebase-admin SDK
    ↓
Firestore
```

### Client Side
- The Flutter app makes HTTP requests to the backend API
- No direct Firestore SDK calls from client code
- Firebase is only used for client-side features like Firebase AI (Vertex AI), App Check, etc.

### Backend Side
- The Node.js TypeScript service (`services/api`) handles all Firestore operations
- Uses `firebase-admin` SDK with service account credentials
- Admin SDK bypasses security rules and has full database access
- Can implement custom authorization, validation, and business logic

## Benefits

1. **Security**: All data access is controlled by backend logic
2. **Flexibility**: Can implement custom auth schemes beyond Firebase Auth
3. **Anonymous users**: Support no-login mode safely
4. **Rate limiting**: Prevent abuse at the API layer
5. **Data validation**: Server-side validation before writes
6. **Audit logging**: Track all operations in backend logs
7. **Cost control**: Backend can implement caching and optimize queries

## Deployment

Deploy security rules:
```bash
firebase deploy --only firestore:rules
```

Deploy indexes (when needed):
```bash
firebase deploy --only firestore:indexes
```

## Future Considerations

If authentication is added later:
- Rules can be updated to allow authenticated client access for specific collections
- Backend remains the source of truth for sensitive operations
- Hybrid model: Some reads from client, all writes through backend
