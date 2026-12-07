import { DataSource } from 'typeorm';
import { OrderItem } from '../orders/entities/order-item.entity';
import { Order } from '../orders/entities/order.entity';
import { Stall } from '../stalls/entities/stall.entity';
import { Menu } from './entities/menu.entity';
import { MenusRepository } from './menus.repository';

describe('MenusRepository (Integration Test - Database & QueryBuilder)', () => {
  let dataSource: DataSource;
  let repository: MenusRepository;
  let stallId: number;

  beforeAll(async () => {
    dataSource = new DataSource({
      type: 'sqljs',
      entities: [Stall, Menu, Order, OrderItem],
      synchronize: true,
      dropSchema: true,
    });
    await dataSource.initialize();

    const stall = await dataSource.getRepository(Stall).save({
      name: 'Warung Uji Integrasi',
      location: 'Gedung Lab Informatika',
      is_open: true,
    });
    stallId = stall.id;

    repository = new MenusRepository(dataSource.getRepository(Menu));
  });

  afterAll(async () => {
    if (dataSource?.isInitialized) {
      await dataSource.destroy();
    }
  });

  it('menyimpan, mencari berdasarkan nama/ID, dan menjaga constraint UNIQUE pada kolom name', async () => {
    const created = await repository.create({
      stall_id: stallId,
      name: 'Bakmi Jawa Spesial',
      category: 'makanan',
      price: 15000,
      stock: 12,
    });

    const foundById = await repository.findById(created.id);
    expect(foundById?.name).toBe('Bakmi Jawa Spesial');
    expect(foundById?.version).toBe(1);

    await expect(
      repository.create({
        stall_id: stallId,
        name: 'Bakmi Jawa Spesial',
        category: 'makanan',
        price: 16000,
        stock: 5,
      }),
    ).rejects.toThrow();
  });

  it('menerapkan filtering, pencarian case-insensitive, offset pagination, dan tie-breaker sorting id:asc', async () => {
    const menuA = await repository.create({
      stall_id: stallId,
      name: 'Teh Tarik Hangat',
      category: 'minuman',
      price: 8000,
      stock: 20,
    });
    const menuB = await repository.create({
      stall_id: stallId,
      name: 'Es Jeruk Segar',
      category: 'minuman',
      price: 8000,
      stock: 15,
    });

    const sortedMinuman = await repository.findPaginated({
      category: 'minuman',
      sort: 'price:asc',
      page: 1,
      limit: 10,
    });

    expect(sortedMinuman.meta.total_items).toBe(2);
    // Harga sama (8000) → urutan ditentukan oleh tie-breaker id:asc
    expect(sortedMinuman.data.map((menu) => menu.id)).toEqual([
      menuA.id,
      menuB.id,
    ]);

    const searched = await repository.findPaginated({
      search: 'jeruk',
      page: 1,
      limit: 5,
    });
    expect(searched.data).toHaveLength(1);
    expect(searched.data[0].id).toBe(menuB.id);
  });
});
