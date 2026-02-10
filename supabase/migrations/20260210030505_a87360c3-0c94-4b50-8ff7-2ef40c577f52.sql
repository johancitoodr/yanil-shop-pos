
-- Enum for roles
CREATE TYPE public.app_role AS ENUM ('admin', 'vendedor');

-- User roles table
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Profiles table
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT '',
  phone TEXT DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Categories table
CREATE TABLE public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

-- Products table
CREATE TABLE public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  category_id UUID REFERENCES public.categories(id),
  code TEXT UNIQUE,
  purchase_price NUMERIC(12,2) NOT NULL DEFAULT 0,
  sale_price NUMERIC(12,2) NOT NULL DEFAULT 0,
  stock_quantity INTEGER NOT NULL DEFAULT 0,
  min_stock INTEGER NOT NULL DEFAULT 5,
  image_url TEXT DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

-- Customers table
CREATE TABLE public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  phone TEXT DEFAULT '',
  address TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;

-- Suppliers table
CREATE TABLE public.suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  contact_name TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  address TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;

-- Sales table
CREATE TABLE public.sales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID REFERENCES public.customers(id),
  user_id UUID REFERENCES auth.users(id) NOT NULL,
  sale_type TEXT NOT NULL DEFAULT 'immediate' CHECK (sale_type IN ('immediate', 'order')),
  delivery_date DATE,
  payment_method TEXT NOT NULL DEFAULT 'cash' CHECK (payment_method IN ('cash', 'card', 'transfer', 'credit', 'mixed')),
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,
  itbis_rate NUMERIC(5,2) NOT NULL DEFAULT 0,
  itbis_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  total NUMERIC(12,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'pending', 'cancelled')),
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;

-- Sale items table
CREATE TABLE public.sale_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id UUID REFERENCES public.sales(id) ON DELETE CASCADE NOT NULL,
  product_id UUID REFERENCES public.products(id) NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  unit_price NUMERIC(12,2) NOT NULL DEFAULT 0,
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.sale_items ENABLE ROW LEVEL SECURITY;

-- Sale payments (for mixed payments)
CREATE TABLE public.sale_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id UUID REFERENCES public.sales(id) ON DELETE CASCADE NOT NULL,
  method TEXT NOT NULL CHECK (method IN ('cash', 'card', 'transfer', 'credit')),
  amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.sale_payments ENABLE ROW LEVEL SECURITY;

-- Invoices table
CREATE TABLE public.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id UUID REFERENCES public.sales(id) NOT NULL,
  invoice_number SERIAL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;

-- Accounts receivable (credit sales)
CREATE TABLE public.accounts_receivable (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id UUID REFERENCES public.sales(id) NOT NULL,
  customer_id UUID REFERENCES public.customers(id) NOT NULL,
  original_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  paid_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  balance NUMERIC(12,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'partial', 'paid')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.accounts_receivable ENABLE ROW LEVEL SECURITY;

-- Customer payments (abonos)
CREATE TABLE public.customer_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID REFERENCES public.accounts_receivable(id) NOT NULL,
  amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL DEFAULT 'cash' CHECK (payment_method IN ('cash', 'card', 'transfer')),
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.customer_payments ENABLE ROW LEVEL SECURITY;

-- Accounts payable (supplier debts)
CREATE TABLE public.accounts_payable (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_id UUID REFERENCES public.suppliers(id) NOT NULL,
  description TEXT DEFAULT '',
  original_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  paid_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  balance NUMERIC(12,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'partial', 'paid')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.accounts_payable ENABLE ROW LEVEL SECURITY;

-- Supplier payments
CREATE TABLE public.supplier_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID REFERENCES public.accounts_payable(id) NOT NULL,
  amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL DEFAULT 'cash' CHECK (payment_method IN ('cash', 'card', 'transfer')),
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.supplier_payments ENABLE ROW LEVEL SECURITY;

-- Inventory movements
CREATE TABLE public.inventory_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID REFERENCES public.products(id) NOT NULL,
  movement_type TEXT NOT NULL CHECK (movement_type IN ('in', 'out', 'adjustment')),
  quantity INTEGER NOT NULL,
  reason TEXT DEFAULT '',
  reference_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;

-- Helper function: has_role
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

-- Helper: is_admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_role(auth.uid(), 'admin')
$$;

-- Helper: is_vendedor
CREATE OR REPLACE FUNCTION public.is_vendedor()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_role(auth.uid(), 'vendedor')
$$;

-- Helper: is_staff (admin or vendedor)
CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'vendedor')
$$;

-- Updated_at trigger function
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (user_id, full_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', ''));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Updated_at triggers
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_products_updated_at BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_customers_updated_at BEFORE UPDATE ON public.customers FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_suppliers_updated_at BEFORE UPDATE ON public.suppliers FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_ar_updated_at BEFORE UPDATE ON public.accounts_receivable FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_ap_updated_at BEFORE UPDATE ON public.accounts_payable FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- RLS POLICIES

-- Profiles: users read own, admin reads all
CREATE POLICY "Users read own profile" ON public.profiles FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "System inserts profiles" ON public.profiles FOR INSERT WITH CHECK (true);

-- User roles: admin manages, staff reads own
CREATE POLICY "Admin manages roles" ON public.user_roles FOR ALL USING (public.is_admin());
CREATE POLICY "Users read own role" ON public.user_roles FOR SELECT USING (auth.uid() = user_id);

-- Categories: staff reads, admin writes
CREATE POLICY "Staff reads categories" ON public.categories FOR SELECT USING (public.is_staff());
CREATE POLICY "Admin manages categories" ON public.categories FOR ALL USING (public.is_admin());

-- Products: staff reads, admin writes
CREATE POLICY "Staff reads products" ON public.products FOR SELECT USING (public.is_staff());
CREATE POLICY "Admin manages products" ON public.products FOR INSERT WITH CHECK (public.is_admin());
CREATE POLICY "Admin updates products" ON public.products FOR UPDATE USING (public.is_admin());
CREATE POLICY "Admin deletes products" ON public.products FOR DELETE USING (public.is_admin());

-- Customers: staff reads, admin writes
CREATE POLICY "Staff reads customers" ON public.customers FOR SELECT USING (public.is_staff());
CREATE POLICY "Admin manages customers" ON public.customers FOR INSERT WITH CHECK (public.is_admin());
CREATE POLICY "Admin updates customers" ON public.customers FOR UPDATE USING (public.is_admin());
CREATE POLICY "Admin deletes customers" ON public.customers FOR DELETE USING (public.is_admin());

-- Suppliers: admin only
CREATE POLICY "Admin manages suppliers" ON public.suppliers FOR ALL USING (public.is_admin());

-- Sales: staff reads, staff creates, admin manages
CREATE POLICY "Staff reads sales" ON public.sales FOR SELECT USING (public.is_staff());
CREATE POLICY "Staff creates sales" ON public.sales FOR INSERT WITH CHECK (public.is_staff());
CREATE POLICY "Admin updates sales" ON public.sales FOR UPDATE USING (public.is_admin());
CREATE POLICY "Admin deletes sales" ON public.sales FOR DELETE USING (public.is_admin());

-- Sale items
CREATE POLICY "Staff reads sale_items" ON public.sale_items FOR SELECT USING (public.is_staff());
CREATE POLICY "Staff creates sale_items" ON public.sale_items FOR INSERT WITH CHECK (public.is_staff());
CREATE POLICY "Admin updates sale_items" ON public.sale_items FOR UPDATE USING (public.is_admin());
CREATE POLICY "Admin deletes sale_items" ON public.sale_items FOR DELETE USING (public.is_admin());

-- Sale payments
CREATE POLICY "Staff reads sale_payments" ON public.sale_payments FOR SELECT USING (public.is_staff());
CREATE POLICY "Staff creates sale_payments" ON public.sale_payments FOR INSERT WITH CHECK (public.is_staff());
CREATE POLICY "Admin manages sale_payments" ON public.sale_payments FOR ALL USING (public.is_admin());

-- Invoices
CREATE POLICY "Staff reads invoices" ON public.invoices FOR SELECT USING (public.is_staff());
CREATE POLICY "Staff creates invoices" ON public.invoices FOR INSERT WITH CHECK (public.is_staff());
CREATE POLICY "Admin manages invoices" ON public.invoices FOR ALL USING (public.is_admin());

-- Accounts receivable: admin manages
CREATE POLICY "Staff reads AR" ON public.accounts_receivable FOR SELECT USING (public.is_staff());
CREATE POLICY "Admin manages AR" ON public.accounts_receivable FOR INSERT WITH CHECK (public.is_admin());
CREATE POLICY "Admin updates AR" ON public.accounts_receivable FOR UPDATE USING (public.is_admin());
CREATE POLICY "Admin deletes AR" ON public.accounts_receivable FOR DELETE USING (public.is_admin());

-- Customer payments
CREATE POLICY "Staff reads customer_payments" ON public.customer_payments FOR SELECT USING (public.is_staff());
CREATE POLICY "Admin manages customer_payments" ON public.customer_payments FOR ALL USING (public.is_admin());

-- Accounts payable: admin only
CREATE POLICY "Admin manages AP" ON public.accounts_payable FOR ALL USING (public.is_admin());

-- Supplier payments: admin only
CREATE POLICY "Admin manages supplier_payments" ON public.supplier_payments FOR ALL USING (public.is_admin());

-- Inventory movements
CREATE POLICY "Staff reads movements" ON public.inventory_movements FOR SELECT USING (public.is_staff());
CREATE POLICY "Staff creates movements" ON public.inventory_movements FOR INSERT WITH CHECK (public.is_staff());
CREATE POLICY "Admin manages movements" ON public.inventory_movements FOR ALL USING (public.is_admin());

-- Insert default categories
INSERT INTO public.categories (name) VALUES 
  ('Celulares'),
  ('Accesorios'),
  ('Cargadores'),
  ('Fundas'),
  ('Protectores de Pantalla'),
  ('Audífonos'),
  ('Tablets'),
  ('Smartwatches'),
  ('Otros');
