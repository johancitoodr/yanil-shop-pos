import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { DollarSign, TrendingUp, CreditCard, AlertTriangle, ShoppingCart, Package } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

interface DashboardStats {
  todaySales: number;
  weekSales: number;
  monthSales: number;
  totalReceivable: number;
  totalPayable: number;
  lowStockCount: number;
  topProducts: { name: string; total: number }[];
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats>({
    todaySales: 0,
    weekSales: 0,
    monthSales: 0,
    totalReceivable: 0,
    totalPayable: 0,
    lowStockCount: 0,
    topProducts: [],
  });

  useEffect(() => {
    const fetchStats = async () => {
      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
      const weekStart = new Date(now.getTime() - 7 * 86400000).toISOString();
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

      // Non-credit sales (direct income)
      const [todayRes, weekRes, monthRes, arRes, apRes, lowStockRes] = await Promise.all([
        supabase.from("sales").select("total").gte("created_at", todayStart).neq("payment_method", "credit").eq("status", "completed"),
        supabase.from("sales").select("total").gte("created_at", weekStart).neq("payment_method", "credit").eq("status", "completed"),
        supabase.from("sales").select("total").gte("created_at", monthStart).neq("payment_method", "credit").eq("status", "completed"),
        supabase.from("accounts_receivable").select("balance").neq("status", "paid"),
        supabase.from("accounts_payable").select("balance").neq("status", "paid"),
        supabase.from("products").select("id, stock_quantity, min_stock").eq("is_active", true),
      ]);

      // Credit sales income = payments received on credit accounts (abonos)
      const [todayCreditPayments, weekCreditPayments, monthCreditPayments] = await Promise.all([
        supabase.from("customer_payments").select("amount").gte("created_at", todayStart),
        supabase.from("customer_payments").select("amount").gte("created_at", weekStart),
        supabase.from("customer_payments").select("amount").gte("created_at", monthStart),
      ]);

      const sum = (data: any[], field = "total") => data?.reduce((a, b) => a + Number(b[field] || 0), 0) || 0;
      const sumBalance = (data: any[]) => data?.reduce((a, b) => a + Number(b.balance || 0), 0) || 0;
      const sumAmount = (data: any[]) => data?.reduce((a, b) => a + Number(b.amount || 0), 0) || 0;

      // Total income = direct sales + credit payments received
      const todayTotal = sum(todayRes.data || []) + sumAmount(todayCreditPayments.data || []);
      const weekTotal = sum(weekRes.data || []) + sumAmount(weekCreditPayments.data || []);
      const monthTotal = sum(monthRes.data || []) + sumAmount(monthCreditPayments.data || []);

      // Top products - get sale_items with product names
      const { data: saleItems } = await supabase
        .from("sale_items")
        .select("quantity, product_id, products(name)")
        .limit(500);

      const productMap = new Map<string, { name: string; total: number }>();
      saleItems?.forEach((item: any) => {
        const name = item.products?.name || "Desconocido";
        const existing = productMap.get(item.product_id) || { name, total: 0 };
        existing.total += item.quantity;
        productMap.set(item.product_id, existing);
      });

      const topProducts = Array.from(productMap.values())
        .sort((a, b) => b.total - a.total)
        .slice(0, 10);

      const lowStockCount = (lowStockRes.data || []).filter((p: any) => p.stock_quantity <= p.min_stock).length;

      setStats({
        todaySales: todayTotal,
        weekSales: weekTotal,
        monthSales: monthTotal,
        totalReceivable: sumBalance(arRes.data || []),
        totalPayable: sumBalance(apRes.data || []),
        lowStockCount,
        topProducts,
      });
    };

    fetchStats();
  }, []);

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat("es-DO", { style: "currency", currency: "DOP" }).format(val);

  const statCards = [
    { title: "Ventas Hoy", value: formatCurrency(stats.todaySales), icon: DollarSign, color: "text-primary" },
    { title: "Ventas Semana", value: formatCurrency(stats.weekSales), icon: TrendingUp, color: "text-primary" },
    { title: "Ventas Mes", value: formatCurrency(stats.monthSales), icon: TrendingUp, color: "text-primary" },
    { title: "Por Cobrar", value: formatCurrency(stats.totalReceivable), icon: CreditCard, color: "text-warning" },
    { title: "Por Pagar", value: formatCurrency(stats.totalPayable), icon: CreditCard, color: "text-destructive" },
    { title: "Stock Bajo", value: stats.lowStockCount.toString(), icon: AlertTriangle, color: stats.lowStockCount > 0 ? "text-destructive" : "text-muted-foreground" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
        <div className="flex gap-2">
          <Button onClick={() => navigate("/ventas")} size="sm">
            <ShoppingCart className="mr-2 h-4 w-4" /> Nueva Venta
          </Button>
          <Button variant="outline" onClick={() => navigate("/inventario")} size="sm">
            <Package className="mr-2 h-4 w-4" /> Inventario
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {statCards.map((card) => (
          <Card key={card.title}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{card.title}</CardTitle>
              <card.icon className={`h-4 w-4 ${card.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{card.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {stats.topProducts.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Productos Más Vendidos</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={stats.topProducts}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" angle={-30} textAnchor="end" height={80} fontSize={12} />
                <YAxis />
                <Tooltip />
                <Bar dataKey="total" fill="hsl(340, 65%, 55%)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
