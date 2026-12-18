# Comprehensive Admin Authentication System

## Overview

This implementation provides a complete multi-tiered admin authentication system with three distinct login portals and enhanced security features.

---

## 1. Super Admin Login Portal (`/superadmin/login`)

### Super Admin Features

- **Restricted Access**: Only users with `SUPER_ADMIN` role can access.
- **Multi-Factor Authentication (MFA)**: Mandatory 2FA/TOTP verification.
- **Enhanced Security**: Red-themed interface signifying critical access level.
- **Activity Logging**: All login attempts are logged with IP tracking.
- **Session Management**: 5-minute automatic logout with monitoring.

### Super Admin Components

- `SuperAdminLoginScreen.js` - Login form and credential verification.
- `MFAVerificationScreen.js` - TOTP and backup code verification.
- `/app/superadmin/login/page.js` - Page component.
- `/app/superadmin/dashboard/page.js` - Protected dashboard.

### Super Admin API Endpoints

- `POST /api/verify-mfa` - Verify TOTP or backup codes.

### Super Admin Usage

```typescript
// Access Super Admin Portal
/superadmin/login
```

---

## 2. Enhanced Admin Login Portal (`/admin/enhanced-login`)

### Enhanced Admin Features

- **IP Tracking**: Logs all login IP addresses.
- **Failed Attempt Detection**: Locks account after 5 failed attempts.
- **Device Trust**: Optional "Remember this device" functionality.
- **Security Monitoring**: Tracks login patterns and suspicious activity.
- **Audit Trail**: Complete login history with timestamps.

### Enhanced Admin Components

- `EnhancedAdminLoginScreen.js` - Enhanced admin login form.
- `/app/admin/enhanced-login/page.js` - Page component.

### Enhanced Admin API Endpoints

- `POST /api/admin-login` - Track and log admin login attempts.

### Enhanced Admin Access Requirements

- Role: `ADMIN` or `SUPER_ADMIN`.
- Status: `ACTIVE`.
- Permissions: `ACCESS_ADMIN_CONSOLE`.

### Enhanced Admin Usage

```typescript
// Access Enhanced Admin Portal
/admin/enhanced-login
---

## 3. Standard Admin Login Portal (`/admin/login`)

### Standard Admin Features

- **Original Login**: Existing standard admin login.
- **Backward Compatible**: Works with existing admin accounts.
- **Role-Based Access**: Supports multiple admin roles.

### Standard Admin Components

- `AdminLoginScreen.js` - Standard admin login.
- `/app/admin/login/page.js` - Page component.

### Standard Admin Usage

```typescript
// Access Standard Admin Portal
/admin/login
```

---

## Authentication Flow

### Super Admin Flow

```text
Super Admin Login (/superadmin/login)
    ->
Email & Password Verification
    ->
Role Check (Must be SUPER_ADMIN)
    ->
MFA Verification (TOTP or Backup Code)
    ->
Login Tracking (IP, Device, Timestamp)
    ->
Super Admin Dashboard (/superadmin/dashboard)
```

### Enhanced Admin Flow

```text
Enhanced Admin Login (/admin/enhanced-login)
    ->
Email & Password Verification
    ->
Admin Access Check
    ->
Failed Attempt Validation
    ->
IP & Device Tracking
    ->
Admin Dashboard (/admin/dashboard)
```

---

## Security Features

### Multi-Factor Authentication (MFA)

- **TOTP Support**: Time-based one-time passwords (Google Authenticator, Authy).
- **Backup Codes**: 10 single-use backup codes for account recovery.
- **Failed Attempt Limit**: Max 5 verification attempts.
- **Account Lockout**: Prevents brute force attacks.

### IP & Device Tracking

- Logs all login IP addresses.
- Tracks device trust levels.
- Detects new IP addresses.
- Maintains login history.

### Failed Login Protection

- Tracks failed login attempts.
- Locks account after 5 failed attempts.
- Automatic unlock after timeout period.
- Alerts administrator on suspicious activity.

### Session Management

- 5-minute inactivity timeout.
- Session persistence in browser.
- Automatic logout on navigation.
- Secure session destruction.

---

## User Record Fields

### MFA Configuration

```javascript
{
  mfaEnabled: boolean, // MFA activation status
  mfaSecret: string, // TOTP secret key
  mfaBackupCodes: [ // Array of backup codes
    {
      code: string, // Backup code value
      used: boolean, // Whether code has been used
      usedAt: string // Timestamp of use
    }
  ],
  lastMFAVerification: string, // Last successful MFA verification
  mfaFailedAttempts: number // Failed MFA verification attempts
}
```

### Login Tracking

```javascript
{
  lastLogin: string, // Last login timestamp
  lastLoginIP: string, // Last login IP address
  loginIPs: [ // Array of all login IPs
    {
      address: string, // IP address
      firstSeenAt: string, // First login from this IP
      lastSeenAt: string, // Last login from this IP
      loginCount: number // Total logins from this IP
    }
  ],
  failedLoginAttempts: number, // Consecutive failed attempts
  accountLocked: boolean, // Account lock status
  loginCount: number // Total login count
}
```

---

## Database Collections

### Login Logs

```text
users/{uid}/login_logs/{timestamp}
{
  uid: string,
  email: string,
  phone: string,
  ipAddress: string,
  loginType: string, // "admin" or "superadmin"
  userAgent: string,
  timestamp: string,
  rememberMe: boolean,
  newIPAddress: boolean
}
```

---

## Configuration & Customization

### Session Timeout

```javascript
// In lib/auth-session.js
export const SESSION_TIMEOUT_MINUTES = 5;
```

### Failed Attempt Limit

```javascript
// In AdminLoginScreen.js
const MAX_FAILED_ATTEMPTS = 5;
```

### MFA Attempt Limit

```javascript
// In MFAVerificationScreen.js
const MAX_ATTEMPTS = 5;
```

---

## API Routes

### POST /api/verify-mfa

Verifies TOTP or backup codes for MFA.

**Request:**

```json
{
  "uid": "user-id",
  "totpCode": "123456", // For TOTP verification
  "backupCode": "XXXX-XXXX", // For backup code verification
  "type": "totp" | "backup"
}
```

**Response (Success):**

```json
{
  "message": "MFA verification successful",
  "verified": true
}
```

### POST /api/admin-login

Logs admin login attempts and tracks security metrics.

**Request:**

```json
{
  "uid": "user-id",
  "email": "admin@example.com",
  "phone": "+1234567890",
  "ipAddress": "192.168.1.1",
  "loginType": "enhanced-admin",
  "rememberMe": true
}
```

**Response:**

```json
{
  "message": "Login recorded successfully",
  "newIP": false
}
```

---

## Access Control Matrix

|Role|Portal|MFA Required|Device Trust|Session Timeout|
|---|---|---|---|---|
|SUPER_ADMIN|/superadmin/login|Required|Tracked|5 mins|
|ADMIN|/admin/enhanced-login|Optional|Tracked|5 mins|
|ADMIN|/admin/login|Optional|Basic|5 mins|
|MANAGER|/admin/login|Optional|Basic|5 mins|
|Other Roles|Restricted|N/A|N/A|N/A|

---

## Implementation Checklist

- Super Admin Login Portal created.
- Enhanced Admin Login Portal created.
- MFA verification system.
- IP tracking integration.
- Failed attempt detection.
- Login history storage.
- Dashboard protection.
- Email notifications (optional).
- SMS alerts (optional).
- Suspicious activity detection (optional).

---

## Login URLs Reference

| Portal | URL | Role Required |
| --- | --- | --- |
| Super Admin | `/superadmin/login` | SUPER_ADMIN |
| Enhanced Admin | `/admin/enhanced-login` | ADMIN, MANAGER, SUPER_ADMIN |
| Standard Admin | `/admin/login` | ADMIN, MANAGER, SUPER_ADMIN |
| User Login | `/login` | All authenticated users |

---

## Troubleshooting

### "Configuration Not Found" Error

- Enable Firebase Authentication in Console.
- Enable Email/Password provider.
- Check CORS settings.

### "Window is Not Defined" Error

- MFA is being called on server side.
- Fixed in `firebaseConfig.js` with lazy loading.

### "Access Denied" Error

- User doesn't have required role.
- Access status is not `ACTIVE`.
- Account is locked.

### "Invalid MFA Code" Error

- Code has expired (TOTP codes expire every 30 seconds).
- User has exceeded attempt limit.
- Backup code already used.

---

## Security Best Practices

1. **Never log or store passwords**
2. **Use HTTPS for all authentication requests**
3. **Implement rate limiting on login attempts**
4. **Enable Firebase Security Rules enforcement**
5. **Regularly audit login logs**
6. **Monitor for suspicious IP patterns**
7. **Keep MFA backup codes secure**
8. **Enable two-step verification**
9. **Use strong password requirements**
10. **Implement session monitoring**

---

## Future Enhancements

1. **Hardware Security Keys**: Support for YubiKey/FIDO2
2. **Biometric Authentication**: Fingerprint/Face recognition
3. **Risk Assessment**: Real-time security risk scoring
4. **Adaptive Authentication**: Dynamic security levels
5. **Geolocation Verification**: Location-based access control
6. **SMS/Email Alerts**: Notify on new login attempts
7. **Device Management**: Register and manage trusted devices
8. **Session Recording**: Record sensitive admin sessions
9. **API Key Authentication**: For programmatic access
10. **OAuth 2.0 Integration**: Third-party authentication providers

---

## Support & Maintenance

For issues, feature requests, or improvements, refer to:

- Documentation: See this file.
- Code: `/components/auth/`, `/app/api/`, `/lib/`.
- Firebase Console: [https://console.firebase.google.com/](https://console.firebase.google.com/).

---

**Last Updated:** April 28, 2026
**Status:** Production Ready
