'use client';

import MainLayout from '@/components/templates/MainLayout';
import CartPage from '@/components/shop/CartPage';

export default function CartRoutePage() {
  return (
    <MainLayout>
      <main className="relative mx-auto w-full max-w-6xl px-4 py-10">
        <CartPage />
      </main>
    </MainLayout>
  );
}
