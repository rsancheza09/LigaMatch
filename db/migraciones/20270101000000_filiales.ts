import type { Knex } from 'knex';

/** De qué filial viene un equipo y a qué equipo y jugador corresponde en la app de esa filial. */
export const up = async (knex: Knex): Promise<void> => {
  await knex.schema.alterTable('teams', (table) => {
    table.string('affiliate_key', 32);
    table.uuid('affiliate_team_id');
    table.unique(['tournament_id', 'affiliate_key', 'affiliate_team_id']);
  });
  await knex.schema.alterTable('players', (table) => {
    table.uuid('affiliate_player_id');
    table.unique(['team_id', 'affiliate_player_id']);
  });
};

export const down = async (knex: Knex): Promise<void> => {
  await knex.schema.alterTable('players', (table) => {
    table.dropUnique(['team_id', 'affiliate_player_id']);
    table.dropColumn('affiliate_player_id');
  });
  await knex.schema.alterTable('teams', (table) => {
    table.dropUnique(['tournament_id', 'affiliate_key', 'affiliate_team_id']);
    table.dropColumn('affiliate_team_id');
    table.dropColumn('affiliate_key');
  });
};
