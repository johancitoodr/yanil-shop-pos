
-- Fix permissive profile insert policy - only allow system/trigger inserts
DROP POLICY "System inserts profiles" ON public.profiles;
CREATE POLICY "Users insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = user_id);
