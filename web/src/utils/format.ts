export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatTimestamp(isoString: string): string {
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return isoString;
  }
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
}

export function categoryLabel(category: string): string {
  switch (category) {
    case 'makanan':
      return 'Makanan';
    case 'minuman':
      return 'Minuman';
    case 'snack':
      return 'Camilan';
    default:
      return category;
  }
}

export function orderStatusLabel(status: string): string {
  switch (status) {
    case 'pending':
      return 'Menunggu';
    case 'processing':
      return 'Dimasak';
    case 'completed':
      return 'Selesai';
    case 'cancelled':
      return 'Dibatalkan';
    default:
      return status;
  }
}
