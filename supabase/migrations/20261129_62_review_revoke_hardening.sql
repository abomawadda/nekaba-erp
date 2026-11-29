-- مراجعة أعمال المراحل 30–62: إعادة تطبيق قاعدة «revoke» التي سقطت من migrations المراحل 35–62
-- (دوال security definer وغيرها كانت قابلة للتنفيذ من anon/authenticated — غير مستغلّة حالياً لأن الـ schemas غير مكشوفة، لكنه خرق للاتفاقية)
revoke all on all functions in schema api from public, anon, authenticated;
revoke all on all functions in schema core from public, anon, authenticated;
revoke all on all functions in schema finance from public, anon, authenticated;
revoke all on all functions in schema treasury from public, anon, authenticated;
revoke all on all functions in schema benefits from public, anon, authenticated;
revoke all on all functions in schema activities from public, anon, authenticated;
revoke all on all functions in schema grants from public, anon, authenticated;
revoke all on all functions in schema governance from public, anon, authenticated;
revoke all on all functions in schema audit from public, anon, authenticated;
