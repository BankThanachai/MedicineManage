import { db } from './db';
import { byName, drugName } from './options';

/** Every drug in the register, by name. */
export const allDrugs = async () =>
  (await db.drug.findMany({ where: { deletedAt: null } })).map((d) => ({ id: d.id, name: drugName(d), form: d.form, unit: d.unit, required: d.required })).sort((a, b) => byName(a.name, b.name));
