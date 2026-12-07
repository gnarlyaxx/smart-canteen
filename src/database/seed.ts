import { AppDataSource } from './data-source';
import { Menu, MenuCategory } from '../menus/entities/menu.entity';
import { Stall } from '../stalls/entities/stall.entity';

interface SeedStall {
  name: string;
  location: string;
  is_open: boolean;
  menus: Array<{
    name: string;
    category: MenuCategory;
    price: number;
    stock: number;
  }>;
}

const DEMO_STALLS: SeedStall[] = [
  {
    name: 'Warung Bu Sari',
    location: 'Gedung A Lt. 1 - Stan 01',
    is_open: true,
    menus: [
      { name: 'Nasi Goreng Kampus Spesial', category: 'makanan', price: 15000, stock: 24 },
      { name: 'Ayam Geprek Sambal Matah', category: 'makanan', price: 18000, stock: 18 },
      { name: 'Soto Ayam Lamongan', category: 'makanan', price: 14000, stock: 15 },
      { name: 'Tempe Mendoan Hangat', category: 'snack', price: 6000, stock: 30 },
    ],
  },
  {
    name: 'Kedai Jus & Kopi Teknik',
    location: 'Selasar Fakultas Teknik - Stan 04',
    is_open: true,
    menus: [
      { name: 'Es Teh Manis Jumbo', category: 'minuman', price: 5000, stock: 40 },
      { name: 'Es Kopi Susu Gula Aren', category: 'minuman', price: 12000, stock: 22 },
      { name: 'Jus Alpukat Cokelat', category: 'minuman', price: 13000, stock: 14 },
      { name: 'Roti Bakar Keju Cokelat', category: 'snack', price: 10000, stock: 16 },
    ],
  },
  {
    name: 'Mie & Bakso Pak Budi',
    location: 'Gedung B Lt. 1 - Stan 07',
    is_open: true,
    menus: [
      { name: 'Mie Ayam Jamur Pangsit', category: 'makanan', price: 14000, stock: 20 },
      { name: 'Bakso Urat Komplit', category: 'makanan', price: 17000, stock: 12 },
      { name: 'Es Jeruk Peras Murni', category: 'minuman', price: 7000, stock: 25 },
      { name: 'Tahu Walik Crispy', category: 'snack', price: 8000, stock: 18 },
    ],
  },
];

async function runSeed(): Promise<void> {
  await AppDataSource.initialize();

  const stallRepo = AppDataSource.getRepository(Stall);
  const menuRepo = AppDataSource.getRepository(Menu);

  let insertedStalls = 0;
  let insertedMenus = 0;

  for (const stallSpec of DEMO_STALLS) {
    let stall = await stallRepo.findOne({ where: { name: stallSpec.name } });
    if (!stall) {
      stall = stallRepo.create({
        name: stallSpec.name,
        location: stallSpec.location,
        is_open: stallSpec.is_open,
      });
      stall = await stallRepo.save(stall);
      insertedStalls += 1;
    }

    for (const menuSpec of stallSpec.menus) {
      const existingMenu = await menuRepo.findOne({ where: { name: menuSpec.name } });
      if (!existingMenu) {
        const menu = menuRepo.create({
          stall_id: stall.id,
          name: menuSpec.name,
          category: menuSpec.category,
          price: menuSpec.price,
          stock: menuSpec.stock,
          is_available: menuSpec.stock > 0,
        });
        await menuRepo.save(menu);
        insertedMenus += 1;
      }
    }
  }

  console.log(
    `Seed selesai: +${insertedStalls} stan baru, +${insertedMenus} menu baru.`,
  );
  await AppDataSource.destroy();
}

runSeed().catch((err) => {
  console.error('Gagal menjalankan seed:', err);
  process.exit(1);
});
