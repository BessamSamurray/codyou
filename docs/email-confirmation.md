# Confirmation email activation (external Supabase + Resend)

The email source is `supabase/templates/confirm-signup.html`. It adapts the uploaded Stitch design to table-based, inline-styled Arabic RTL email HTML. Its subject is `تأكيد بريدك الإلكتروني — COD YOU`.

**Status:** the HTML source and this activation guide live in the repository, but hosted activation below is still manual. Deploying the app or applying migrations does not upload the template to Supabase Auth; until the dashboard steps are done, new signups use the project's default confirmation email.

## Activation required in the hosted project

1. In [Supabase Authentication → Email Templates](https://supabase.com/dashboard/project/lxfgczdincyjtmfpyecm/auth/templates), open **Confirm sign up**, set the subject above, and paste the HTML source into the body. Save it. Repository templates are not automatically uploaded by an app publish or migration.
2. Verify **Confirm email** is enabled. Do not change auto-confirm silently: enabling confirmation changes when new users can sign in.
3. Configure Resend in Supabase's **SMTP Settings**, using the SMTP settings and a real verified sender domain provided by Resend. Enter the provider credential directly in Supabase; never paste it into chat or commit it. A Lovable Resend connector does not configure Supabase SMTP, and its gateway connection key is not a Resend SMTP password.
4. Under **URL Configuration**, set the production Site URL to `https://codyou.lovable.app` and allow the intended preview URL if signup is tested there. The current signup flow does not specify an email redirect, so it uses Supabase's Site URL.
5. Disable Resend link tracking for authentication emails to preserve the verification URL. Send a real signup confirmation to an inbox you control, click the link, and verify the merchant can access their own store.

## Activation checklist

- [ ] Supabase Auth **Confirm sign up** subject and body match `supabase/templates/confirm-signup.html`.
- [ ] **Confirm email** is enabled and custom SMTP points at Resend with a verified sender domain.
- [ ] Site URL is the production origin; allowed preview origins are listed if needed.
- [ ] Resend link tracking is off for auth mail.
- [ ] A real signup email arrives, renders `{{ .ConfirmationURL }}`, `{{ .Email }}`, and `{{ .SiteURL }}` correctly, and the link confirms the account.

## Dynamic content and compatibility

- Both the button and fallback link use Supabase's `{{ .ConfirmationURL }}`; the email address uses `{{ .Email }}`. The footer uses `{{ .SiteURL }}`.
- No fake recipient, verification token, sender address, device/location, TLS status, or fixed expiry is included. Password-based signup is not described as passwordless login.
- The shield is a publicly reachable hosted PNG, not an embedded SVG/data URL. Essential content works with remote images disabled.
- The two uploaded Google image URLs redirect to a sign-in page. Their illustration blocks are omitted pending direct image uploads; do not ship broken images.
- Gmail/Outlook-safe table layout and inline styles are used. Rounded corners may fall back to square corners in older Outlook. Preview rendering is not proof of inbox delivery.

References: [Supabase email templates](https://supabase.com/docs/guides/auth/auth-email-templates), [Supabase custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp).
