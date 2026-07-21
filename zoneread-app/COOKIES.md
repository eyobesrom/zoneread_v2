# Cookie position — read before adding analytics

**Current state: strictly-necessary cookies only (the Supabase auth session). No banner. That is correct.**

Strictly-necessary cookies don't require consent under GDPR/ePrivacy. CCPA/CPRA and the Texas DPSA
don't mandate cookie banners either — their trigger is the *sale or sharing* of personal information,
which ZoneRead doesn't do. A banner today would ask families to authorize nothing, add friction to a
trust product, and train them to dismiss dialogs without reading. Don't ship one for appearances.

## The moment this changes

Adding **any** of the following flips the answer and requires prior consent for EU/UK visitors,
plus a real consent manager — not a homemade checkbox:

- Google Analytics, Plausible in cookie mode, PostHog with persistence
- Meta / TikTok / X pixels, or any ad-retargeting tag
- Session recording (Hotjar, FullStory, Clarity)
- A/B testing tools that persist a bucket assignment

## If you add one, do these together

1. Load the tag **only after** consent — a banner that fires the tag on page load is worse than none,
   because it documents the violation.
2. Update Privacy §8 (it currently states affirmatively that there is no banner because there's
   nothing to consent to — that sentence becomes false).
3. Add "reject all" with equal prominence to "accept all". A dark-patterned banner is its own risk.
4. Tell counsel. This is the kind of change that quietly moves you into scope.

## Why this file exists

So the decision is a decision, not an oversight — and so the next person doesn't add a pixel on a
Tuesday and silently break the Privacy Policy.
