import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Trash2, Search, ShoppingCart, Pencil } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import EditSaleDialog from "@/components/EditSaleDialog";

interface Product {
  id: string;
  name: string;
  sale_price: number;
  stock_quantity: number;
  code: string | null;
}

interface CartItem {
  product: Product;
  quantity: number;
}

interface Customer {
  id: string;
  name: string;
}

interface Sale {
  id: string;
  customer_id: string | null;
  customer_name: string | null;
  sale_type: string;
  delivery_date: string | null;
  payment_method: string;
  subtotal: number;
  itbis_amount: number;
  total: number;
  status: string;
  notes: string | null;
  created_at: string;
  customers?: { name: string } | null;
}

export default function Sales() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [searchProd, setSearchProd] = useState("");
  const [customerId, setCustomerId] = useState<string>("");
  const [saleType, setSaleType] = useState<string>("immediate");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<string>("cash");
  const [applyItbis, setApplyItbis] = useState(true);
  const [customerName, setCustomerName] = useState("");
  const [showCustomerName, setShowCustomerName] = useState(false);
  const [tab, setTab] = useState("new");
  const [editSale, setEditSale] = useState<Sale | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [discount, setDiscount] = useState("");

  // Restore stock on page close/navigation
  const cartRef = useRef<CartItem[]>([]);
  useEffect(() => {
    cartRef.current = cart;
  }, [cart]);

  useEffect(() => {
    const restoreStock = async () => {
      const items = cartRef.current;
      if (items.length === 0) return;
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
      for (const c of items) {
        const url = `${import.meta.env.VITE_SUPABASE_URL}/rest/v1/products?id=eq.${c.product.id}`;
        const restoredStock = c.product.stock_quantity + c.quantity;
        fetch(url, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "apikey": import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
            "Authorization": `Bearer ${token}`,
            "Prefer": "return=minimal",
          },
          body: JSON.stringify({ stock_quantity: restoredStock }),
          keepalive: true,
        });
      }
    };

    // Cache token for sync beforeunload
    let cachedToken = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.access_token) cachedToken = session.access_token;
    });

    const handleBeforeUnload = () => {
      const items = cartRef.current;
      if (items.length === 0) return;
      for (const c of items) {
        const url = `${import.meta.env.VITE_SUPABASE_URL}/rest/v1/products?id=eq.${c.product.id}`;
        const restoredStock = c.product.stock_quantity + c.quantity;
        fetch(url, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "apikey": import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
            "Authorization": `Bearer ${cachedToken}`,
            "Prefer": "return=minimal",
          },
          body: JSON.stringify({ stock_quantity: restoredStock }),
          keepalive: true,
        });
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      handleBeforeUnload(); // Also restore on component unmount (React navigation)
    };
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      const [prodRes, custRes, salesRes] = await Promise.all([
        supabase.from("products").select("id, name, sale_price, stock_quantity, code").eq("is_active", true).gt("stock_quantity", 0).order("name"),
        supabase.from("customers").select("id, name").order("name"),
        supabase.from("sales").select("*, customers(name)").order("created_at", { ascending: false }).limit(50),
      ]);
      setProducts((prodRes.data as Product[]) || []);
      setCustomers((custRes.data as Customer[]) || []);
      setSales((salesRes.data as Sale[]) || []);
    };
    fetchData();
  }, []);

  const filteredProducts = products.filter((p) =>
    p.name.toLowerCase().includes(searchProd.toLowerCase()) ||
    (p.code && p.code.toLowerCase().includes(searchProd.toLowerCase()))
  );

  const addToCart = async (product: Product) => {
    const existing = cart.find((c) => c.product.id === product.id);
    if (existing) {
      if (existing.quantity >= product.stock_quantity) {
        toast({ variant: "destructive", title: "Sin stock suficiente" });
        return;
      }
    }
    if (product.stock_quantity < 1) {
      toast({ variant: "destructive", title: "Sin stock suficiente" });
      return;
    }

    // Decrease stock immediately in DB
    const newStock = product.stock_quantity - 1;
    await supabase.from("products").update({ stock_quantity: newStock }).eq("id", product.id);

    // Update local product stock
    setProducts((prev) =>
      prev.map((p) => p.id === product.id ? { ...p, stock_quantity: newStock } : p).filter((p) => p.stock_quantity > 0)
    );

    const updatedProduct = { ...product, stock_quantity: newStock };
    if (existing) {
      setCart((prev) => prev.map((c) => c.product.id === product.id ? { ...c, quantity: c.quantity + 1, product: updatedProduct } : c));
    } else {
      setCart((prev) => [...prev, { product: updatedProduct, quantity: 1 }]);
    }
  };

  const removeFromCart = async (productId: string) => {
    const item = cart.find((c) => c.product.id === productId);
    if (!item) return;
    // Restore stock in DB
    const restoredStock = item.product.stock_quantity + item.quantity;
    await supabase.from("products").update({ stock_quantity: restoredStock }).eq("id", productId);
    setProducts((prev) => {
      const exists = prev.find((p) => p.id === productId);
      if (exists) {
        return prev.map((p) => p.id === productId ? { ...p, stock_quantity: restoredStock } : p);
      }
      return [...prev, { ...item.product, stock_quantity: restoredStock }].sort((a, b) => a.name.localeCompare(b.name));
    });
    setCart((prev) => prev.filter((c) => c.product.id !== productId));
  };

  const updateQuantity = async (productId: string, qty: number) => {
    const item = cart.find((c) => c.product.id === productId);
    if (!item) return;
    if (qty < 1) return removeFromCart(productId);
    const diff = qty - item.quantity;
    const currentDbStock = item.product.stock_quantity;
    if (diff > 0 && diff > currentDbStock) {
      toast({ variant: "destructive", title: "Stock insuficiente" });
      return;
    }
    const newStock = currentDbStock - diff;
    await supabase.from("products").update({ stock_quantity: newStock }).eq("id", productId);
    const updatedProduct = { ...item.product, stock_quantity: newStock };
    setProducts((prev) =>
      prev.map((p) => p.id === productId ? { ...p, stock_quantity: newStock } : p).filter((p) => p.stock_quantity > 0)
    );
    setCart((prev) => prev.map((c) => c.product.id === productId ? { ...c, quantity: qty, product: updatedProduct } : c));
  };

  const subtotal = cart.reduce((sum, c) => sum + c.product.sale_price * c.quantity, 0);
  const discountAmount = Number(discount) || 0;
  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const itbisAmount = applyItbis ? discountedSubtotal * 0.16 : 0;
  const total = discountedSubtotal + itbisAmount;

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat("es-DO", { style: "currency", currency: "DOP" }).format(val);

  const handleSale = async () => {
    if (cart.length === 0) {
      toast({ variant: "destructive", title: "Agrega productos al carrito" });
      return;
    }
    if (paymentMethod === "credit" && (!customerId || customerId === "general")) {
      toast({ variant: "destructive", title: "Selecciona un cliente para venta a crédito" });
      return;
    }

    const saleData = {
      customer_id: customerId && customerId !== "general" ? customerId : null,
      customer_name: customerName || (customerId === "general" || !customerId ? "General" : null),
      user_id: user!.id,
      sale_type: saleType,
      delivery_date: saleType === "order" ? deliveryDate || null : null,
      payment_method: paymentMethod,
      subtotal,
      itbis_rate: applyItbis ? 16 : 0,
      itbis_amount: itbisAmount,
      total,
      status: saleType === "order" ? "pending" : "completed",
    };

    const { data: sale, error: saleError } = await supabase
      .from("sales")
      .insert(saleData)
      .select()
      .single();

    if (saleError || !sale) {
      toast({ variant: "destructive", title: "Error al crear venta", description: saleError?.message });
      return;
    }

    // Insert sale items
    const items = cart.map((c) => ({
      sale_id: sale.id,
      product_id: c.product.id,
      quantity: c.quantity,
      unit_price: c.product.sale_price,
      subtotal: c.product.sale_price * c.quantity,
    }));
    await supabase.from("sale_items").insert(items);

    // Record inventory movements (stock already decreased when added to cart)
    for (const c of cart) {
      await supabase.from("inventory_movements").insert({
        product_id: c.product.id,
        movement_type: "out",
        quantity: c.quantity,
        reason: "Venta",
        reference_id: sale.id,
      });
    }

    // Create invoice
    await supabase.from("invoices").insert({ sale_id: sale.id });

    // If credit sale, create account receivable
    if (paymentMethod === "credit") {
      await supabase.from("accounts_receivable").insert({
        sale_id: sale.id,
        customer_id: customerId,
        original_amount: total,
        balance: total,
      });
    }

    // Sale payment record
    if (paymentMethod !== "credit") {
      await supabase.from("sale_payments").insert({
        sale_id: sale.id,
        method: paymentMethod === "mixed" ? "cash" : paymentMethod,
        amount: total,
      });
    }

    toast({ title: "¡Venta registrada exitosamente!" });
    cartRef.current = []; // Prevent stock restore on unmount
    setCart([]);
    setCustomerId("");
    setCustomerName("");
    setShowCustomerName(false);
    setApplyItbis(true);
    setPaymentMethod("cash");
    setSaleType("immediate");
    setDiscount("");

    // Refresh data
    const [prodRes, salesRes] = await Promise.all([
      supabase.from("products").select("id, name, sale_price, stock_quantity, code").eq("is_active", true).gt("stock_quantity", 0).order("name"),
      supabase.from("sales").select("*, customers(name)").order("created_at", { ascending: false }).limit(50),
    ]);
    setProducts((prodRes.data as Product[]) || []);
    setSales((salesRes.data as Sale[]) || []);
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Ventas</h1>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="new">Nueva Venta</TabsTrigger>
          <TabsTrigger value="history">Historial</TabsTrigger>
        </TabsList>

        <TabsContent value="new" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Product Search */}
            <Card className="lg:col-span-2">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Productos</CardTitle>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input placeholder="Buscar por nombre o código..." value={searchProd} onChange={(e) => setSearchProd(e.target.value)} className="pl-9" />
                </div>
              </CardHeader>
              <CardContent className="max-h-64 overflow-auto p-0">
                <Table>
                  <TableBody>
                    {filteredProducts.slice(0, 20).map((p) => (
                      <TableRow key={p.id} className="cursor-pointer hover:bg-accent" onClick={() => addToCart(p)}>
                        <TableCell className="font-medium">{p.name}</TableCell>
                        <TableCell className="text-muted-foreground text-xs">{p.code}</TableCell>
                        <TableCell className="text-right">{formatCurrency(p.sale_price)}</TableCell>
                        <TableCell className="text-right text-xs text-muted-foreground">Stock: {p.stock_quantity}</TableCell>
                        <TableCell className="text-right">
                          <Button size="sm" variant="ghost"><Plus className="h-4 w-4" /></Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            {/* Cart & Sale Config */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <ShoppingCart className="h-4 w-4" /> Carrito
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {cart.map((c) => (
                  <div key={c.product.id} className="flex items-center justify-between gap-2 text-sm">
                    <span className="truncate flex-1">{c.product.name}</span>
                    <Input
                      type="number"
                      value={c.quantity}
                      onChange={(e) => updateQuantity(c.product.id, Number(e.target.value))}
                      className="w-16 h-8 text-center"
                      min={1}
                    />
                    <span className="text-xs w-20 text-right">{formatCurrency(c.product.sale_price * c.quantity)}</span>
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => removeFromCart(c.product.id)}>
                      <Trash2 className="h-3 w-3 text-destructive" />
                    </Button>
                  </div>
                ))}
                {cart.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">Carrito vacío</p>}

                <div className="border-t pt-3 space-y-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <Label className="text-xs">Cliente</Label>
                      <button
                        type="button"
                        className="text-xs text-primary hover:underline"
                        onClick={() => setShowCustomerName(!showCustomerName)}
                      >
                        {showCustomerName ? "Ocultar" : "Modificar"}
                      </button>
                    </div>
                    <Select value={customerId} onValueChange={setCustomerId}>
                      <SelectTrigger className="h-8"><SelectValue placeholder="General" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="general">General</SelectItem>
                        {customers.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    {showCustomerName && (
                      <Input
                        placeholder="Nombre del cliente"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        className="h-8 mt-1"
                      />
                    )}
                  </div>
                  <div>
                    <Label className="text-xs">Tipo</Label>
                    <Select value={saleType} onValueChange={setSaleType}>
                      <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="immediate">Venta Inmediata</SelectItem>
                        <SelectItem value="order">Pedido</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {saleType === "order" && (
                    <div>
                      <Label className="text-xs">Fecha Entrega</Label>
                      <Input type="date" value={deliveryDate} onChange={(e) => setDeliveryDate(e.target.value)} className="h-8" />
                    </div>
                  )}
                  <div>
                    <Label className="text-xs">Método de Pago</Label>
                    <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                      <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="cash">Efectivo</SelectItem>
                        <SelectItem value="card">Tarjeta</SelectItem>
                        <SelectItem value="transfer">Transferencia</SelectItem>
                        <SelectItem value="credit">Crédito</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-center justify-between">
                    <Label className="text-xs">ITBIS (16%)</Label>
                    <Switch checked={applyItbis} onCheckedChange={setApplyItbis} />
                  </div>
                  <div>
                    <Label className="text-xs">Descuento (RD$)</Label>
                    <Input
                      type="number"
                      placeholder="0.00"
                      value={discount}
                      onChange={(e) => setDiscount(e.target.value)}
                      className="h-8"
                      min={0}
                    />
                  </div>
                </div>

                <div className="border-t pt-3 space-y-1">
                  <div className="flex justify-between text-sm"><span>Subtotal</span><span>{formatCurrency(subtotal)}</span></div>
                  {discountAmount > 0 && <div className="flex justify-between text-sm text-destructive"><span>Descuento</span><span>-{formatCurrency(discountAmount)}</span></div>}
                  {applyItbis && <div className="flex justify-between text-sm text-muted-foreground"><span>ITBIS (16%)</span><span>{formatCurrency(itbisAmount)}</span></div>}
                  <div className="flex justify-between font-bold text-lg"><span>Total</span><span>{formatCurrency(total)}</span></div>
                </div>

                <Button className="w-full" onClick={handleSale} disabled={cart.length === 0}>
                  Confirmar Venta
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="history">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Fecha</TableHead>
                    <TableHead>Cliente</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Pago</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                     <TableHead>Estado</TableHead>
                     <TableHead></TableHead>
                   </TableRow>
                 </TableHeader>
                <TableBody>
                  {sales.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="text-sm">{new Date(s.created_at).toLocaleDateString("es-DO")}</TableCell>
                      <TableCell>{(s.customers as any)?.name || (s as any).customer_name || "—"}</TableCell>
                      <TableCell><Badge variant="outline">{s.sale_type === "immediate" ? "Inmediata" : "Pedido"}</Badge></TableCell>
                      <TableCell className="capitalize">{s.payment_method === "cash" ? "Efectivo" : s.payment_method === "card" ? "Tarjeta" : s.payment_method === "transfer" ? "Transferencia" : s.payment_method === "credit" ? "Crédito" : s.payment_method}</TableCell>
                      <TableCell className="text-right font-medium">{formatCurrency(s.total)}</TableCell>
                      <TableCell>
                         <Badge variant={s.status === "completed" ? "default" : s.status === "pending" ? "secondary" : "destructive"}>
                          {s.status === "completed" ? "Completada" : s.status === "pending" ? "Pendiente" : "Cancelada"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => { setEditSale(s); setEditOpen(true); }}>
                          <Pencil className="h-3 w-3" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <EditSaleDialog
        sale={editSale}
        customers={customers}
        open={editOpen}
        onOpenChange={setEditOpen}
        onSaved={async () => {
          const res = await supabase.from("sales").select("*, customers(name)").order("created_at", { ascending: false }).limit(50);
          setSales((res.data as Sale[]) || []);
        }}
      />
    </div>
  );
}
