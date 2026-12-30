import type { Knex } from 'knex';

export const up = async (knex: Knex): Promise<void> => {
  // Perfiles: Super Admin (system_admin), Admin (tournament_admin), Encargado de Equipo (team_admin) y Arbitraje (referee)
  await knex('roles').insert({ name: 'referee' }).onConflict('name').ignore();
  await knex.schema.alterTable('users', (table) => {
    table.boolean('is_active').notNullable().defaultTo(true);
  });

  await knex.schema.createTable('tournament_referees', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.uuid('tournament_id').notNullable().references('id').inTable('tournaments').onDelete('CASCADE');
    table.timestamps(true, true);
    table.unique(['user_id', 'tournament_id']);
    table.index(['tournament_id']);
  });
  await knex.schema.alterTable('matches', (table) => {
    table.uuid('referee_id').references('id').inTable('users').onDelete('SET NULL');
  });

  // Las solicitudes de cambio también sirven para el cuerpo técnico
  await knex.schema.alterTable('player_change_requests', (table) => {
    table.string('subject', 16).notNullable().defaultTo('player'); // player, staff
    table.uuid('staff_id').references('id').inTable('team_technical_staff').onDelete('SET NULL');
  });

  await knex.schema.createTable('team_sanctions', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('tournament_id').notNullable().references('id').inTable('tournaments').onDelete('CASCADE');
    table.uuid('team_id').notNullable().references('id').inTable('teams').onDelete('CASCADE');
    table.string('reason', 1000).notNullable();
    table.decimal('amount', 12, 2);
    table.date('sanction_date').notNullable();
    table.boolean('is_public').notNullable().defaultTo(false);
    table.uuid('created_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
    table.index(['tournament_id']);
  });

  // Fecha y hora límite para que los encargados programen los partidos de cada jornada
  await knex.schema.createTable('schedule_deadlines', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('tournament_id').notNullable().references('id').inTable('tournaments').onDelete('CASCADE');
    table.integer('round').notNullable();
    table.timestamp('deadline_at', { useTz: true }).notNullable();
    table.timestamps(true, true);
    table.unique(['tournament_id', 'round']);
  });

  await knex.schema.createTable('match_schedule_requests', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('match_id').notNullable().references('id').inTable('matches').onDelete('CASCADE');
    table.uuid('tournament_id').notNullable().references('id').inTable('tournaments').onDelete('CASCADE');
    table.uuid('team_id').notNullable().references('id').inTable('teams').onDelete('CASCADE');
    table.uuid('requested_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamp('scheduled_at', { useTz: true }).notNullable();
    table.uuid('venue_id').references('id').inTable('team_venues').onDelete('SET NULL');
    table.string('reason', 500);
    table.string('status', 16).notNullable().defaultTo('pending'); // pending, approved, rejected
    table.timestamp('decided_at', { useTz: true });
    table.uuid('decided_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
    table.index(['tournament_id', 'status']);
  });
  await knex.raw(
    "create unique index match_schedule_requests_una_pendiente on match_schedule_requests (match_id) where status = 'pending'"
  );
};

export const down = async (knex: Knex): Promise<void> => {
  await knex.schema.dropTableIfExists('match_schedule_requests');
  await knex.schema.dropTableIfExists('schedule_deadlines');
  await knex.schema.dropTableIfExists('team_sanctions');
  await knex('player_change_requests').where({ subject: 'staff' }).delete();
  await knex.schema.alterTable('player_change_requests', (table) => {
    table.dropColumn('staff_id');
    table.dropColumn('subject');
  });
  await knex.schema.alterTable('matches', (table) => table.dropColumn('referee_id'));
  await knex.schema.dropTableIfExists('tournament_referees');
  await knex.schema.alterTable('users', (table) => table.dropColumn('is_active'));
  await knex('roles').where({ name: 'referee' }).delete();
};
