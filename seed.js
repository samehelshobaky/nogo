import db from './db.js';
import { v4 as uuidv4 } from 'uuid';
import bcrypt from 'bcryptjs';

export function seedData() {
  const userCount = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
  if (userCount > 0) return;

  console.log('Seeding database...');

  const adminId = uuidv4();
  const hash = bcrypt.hashSync('admin123', 10);
  db.prepare('INSERT INTO users (id, email, password_hash, full_name, role) VALUES (?, ?, ?, ?, ?)').run(
    adminId, 'admin@nogomia.studio', hash, 'Admin', 'admin'
  );
  console.log('  Admin user: admin@nogomia.studio / admin123');

  const categories = [
    { id: uuidv4(), name: 'Gangs', slug: 'gangs', sort_order: 1 },
    { id: uuidv4(), name: 'Jobs', slug: 'jobs', sort_order: 2 },
    { id: uuidv4(), name: 'Vehicles', slug: 'vehicles', sort_order: 3 },
    { id: uuidv4(), name: 'Housing', slug: 'housing', sort_order: 4 },
    { id: uuidv4(), name: 'Admin', slug: 'admin', sort_order: 5 },
    { id: uuidv4(), name: 'Misc', slug: 'misc', sort_order: 6 },
  ];
  const insertCat = db.prepare('INSERT INTO categories (id, name, slug, sort_order, active) VALUES (?, ?, ?, ?, 1)');
  for (const cat of categories) insertCat.run(cat.id, cat.name, cat.slug, cat.sort_order);

  const scripts = [
    {
      title: 'Nogomia Gang System', ref_code: 'NGM-GANG-001', category: 'Gangs', framework: 'QBCore',
      price: 24.99, original_price: 39.99, featured: 1, sales_count: 47, version: '2.1.0',
      features: ['Territory-based gang zones', 'Dynamic reputation system', 'Gang hideout customization', 'Rival gang wars & events', 'Crafting bench per gang'],
      requirements: ['QBCore', 'ox_lib', 'oxmysql'],
      short_description: 'Full-featured gang management system with territory wars.',
    },
    {
      title: 'Advanced Housing System', ref_code: 'NGM-HOUS-002', category: 'Housing', framework: 'QBCore & ESX',
      price: 34.99, featured: 1, sales_count: 89, version: '3.0.0',
      features: ['Multi-tier property system', 'Fully furnitable interiors', 'Garage integration', 'Property rental system', 'Key management'],
      requirements: ['QBCore or ESX', 'ox_lib'],
      short_description: 'Complete property management for your server.',
    },
    {
      title: 'Premium Police EUP', ref_code: 'NGM-POL-003', category: 'Admin', framework: 'Standalone',
      price: 14.99, is_free: 0, sales_count: 112, version: '1.5.0',
      features: ['100+ uniform variations', 'Rank-based loadouts', 'Custom badge system', 'MDT integration'],
      requirements: ['Standalone'],
      short_description: 'Professional police uniform pack.',
    },
    {
      title: 'Mechanic Job V2', ref_code: 'NGM-MECH-004', category: 'Jobs', framework: 'QBCore',
      price: 19.99, original_price: 29.99, sales_count: 63, version: '2.0.0',
      features: ['Vehicle repair & modding', 'Custom parts system', 'NPC customer system', 'Tow truck integration'],
      requirements: ['QBCore', 'ox_lib'],
      short_description: 'Complete mechanic job with custom parts.',
    },
    {
      title: 'Drugs & Crafting', ref_code: 'NGM-DRUG-005', category: 'Misc', framework: 'QBCore',
      price: 29.99, featured: 1, sales_count: 156, version: '1.8.0',
      features: ['10+ drug types', 'Crafting progression', 'Risk/reward system', 'Police detection system'],
      requirements: ['QBCore', 'ox_lib', 'oxmysql'],
      short_description: 'Advanced drugs & crafting economy system.',
    },
    {
      title: 'Garage Manager', ref_code: 'NGM-GAR-006', category: 'Vehicles', framework: 'QBCore & ESX',
      price: 9.99, is_free: 1, sales_count: 234, version: '1.0.0',
      features: ['Multi-garage support', 'Vehicle impound system', 'Garage types (house, public, gang)', 'Parking ticket system'],
      requirements: ['QBCore or ESX'],
      short_description: 'Free garage management system.',
    },
    {
      title: 'ESX Banking Pro', ref_code: 'NGM-BANK-007', category: 'Misc', framework: 'ESX',
      price: 15.99, sales_count: 38, version: '1.2.0',
      features: ['ATM & mobile banking', 'Bank transfers', 'Account management', 'Transaction history'],
      requirements: ['ESX', 'oxmysql'],
      short_description: 'Modern banking system for ESX servers.',
    },
    {
      title: 'Racing & Street Events', ref_code: 'NGM-RACE-008', category: 'Vehicles', framework: 'QBCore',
      price: 22.99, sales_count: 71, version: '2.0.0',
      features: ['Street races', 'Drift events', 'Drag racing', 'Betting system', 'Leaderboards'],
      requirements: ['QBCore', 'ox_lib'],
      short_description: 'Underground racing with betting & leaderboards.',
    },
  ];

  const insertScript = db.prepare(`INSERT INTO scripts (id, title, description, short_description, images, video_embed_url, price, original_price, tebex_url, category, framework, ref_code, featured, sort_order, version, tags, features, requirements, status, is_free, sales_count)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);

  for (const s of scripts) {
    insertScript.run(
      uuidv4(), s.title, `# ${s.title}\n\n${s.short_description}\n\n## Overview\n\nThis premium script is engineered for FiveM servers running ${s.framework}. Battle-tested and optimized for zero FPS drops.\n\n## Changelog\n\n### v${s.version}\n- Performance optimizations\n- Bug fixes\n- New features added`, s.short_description,
      '["https://images.unsplash.com/photo-1542621334-a254cf47733d?w=800&q=80","https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=800&q=80","https://images.unsplash.com/photo-1518770660439-4636190af475?w=800&q=80"]',
      '', s.price, s.original_price || null, `https://tebex.io/`, s.category, s.framework, s.ref_code, s.featured || 0, 0, s.version,
      '["fivem","fiveM",' + JSON.stringify(s.framework) + ']',
      JSON.stringify(s.features), JSON.stringify(s.requirements), 'active', s.is_free || 0, s.sales_count
    );
  }

  console.log(`  ${scripts.length} scripts seeded`);
  console.log(`  ${categories.length} categories seeded`);
  console.log('Seed complete.');
}
