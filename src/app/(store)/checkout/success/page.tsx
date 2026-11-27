import { redirect } from 'next/navigation';

interface CheckoutSuccessPageProps {
  searchParams: Promise<{ orderId?: string }>;
}

export default async function CheckoutSuccessPage({ searchParams }: CheckoutSuccessPageProps) {
  const params = await searchParams;
  if (params?.orderId) {
    redirect(`/account/orders/${params.orderId}`);
  }
  redirect('/account/orders');
}
