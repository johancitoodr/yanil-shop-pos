
-- Add customer_name column for free-text customer entry
ALTER TABLE public.sales ADD COLUMN customer_name text DEFAULT '';
