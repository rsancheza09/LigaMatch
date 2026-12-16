import { Model as ObjectionModel } from 'objection';
import knex from '@/lib/db';

ObjectionModel.knex(knex);

export class Model extends ObjectionModel {}
