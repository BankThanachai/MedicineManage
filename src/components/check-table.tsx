import { Fragment } from 'react';
import { Table } from '@/components/ui';
import { compare, type Group, type Lot } from '@/lib/compare';
import { thDate } from '@/lib/dates';
import { signed } from '@/lib/options';

/** `input` replaces the counted number while counting; `bad` = what was typed is not a number of units. */
export type CheckLot = Lot & { input?: React.ReactNode; bad?: boolean; why?: React.ReactNode };

const Diff = ({ n, same }: { n: number | null; same: string }) => (n === null ? <span className="none">—</span> : <span className={n < 0 ? 'neg' : n > 0 ? 'pos' : 'even'}>{n ? signed(n) : same}</span>);

/** A drug with one expiry date is one row; with more, a row of totals and a line per date. */
export function CheckTable({ groups }: { groups: Group<CheckLot>[] }) {
  const qty = (n: number | null, unit: string) => (n === null ? <span className="none">—</span> : <>{n}<span className="u"> {unit}</span></>);
  const lotDiff = (l: CheckLot) => (l.bad ? <span className="neg">ไม่ถูกต้อง</span> : <Diff n={l.counted === null ? null : l.counted - l.system} same="ตรง" />);
  return (
    <Table min={1040} cols={[['ยา', 22], ['วันหมดอายุ', 12], ['ต้องมี', 10, true], ['ในระบบ', 10, true], ['นับได้จริง', 12, true], ['เทียบที่ต้องมี', 11, true], ['เทียบกับระบบ', 10, true], ['สาเหตุ', 13]]}>
      {groups.map((g) => {
        const t = compare(g), only = g.lots.length === 1 ? g.lots[0] : null, many = g.lots.length > 1;
        return (
          <Fragment key={g.drugId}>
            <tr className={many ? 'grp' : undefined}>
              <td className="n">{g.drug}</td>
              <td className={only ? undefined : 'mute'}>{only ? thDate(only.expiry) : many ? `${g.lots.length} วันหมดอายุ` : 'ไม่มีในคลัง'}</td>
              <td className="r n">{g.required === null ? <span className="none">–</span> : qty(g.required, g.unit)}</td>
              <td className="r">{qty(t.system, g.unit)}</td>
              <td className="r">{only?.input ?? qty(g.lots.length ? t.counted : null, g.unit)}</td>
              <td className="r"><Diff n={t.gap} same="ครบ" /></td>
              <td className="r">{only ? lotDiff(only) : <Diff n={g.lots.length ? t.diff : null} same="ตรง" />}</td>
              <td className="mute">{only?.why}</td>
            </tr>
            {many && g.lots.map((l, n) => (
              <tr key={l.key} className={n === g.lots.length - 1 ? 'sub last' : 'sub'}>
                <td /><td>{thDate(l.expiry)}</td><td /><td className="r">{qty(l.system, g.unit)}</td><td className="r">{l.input ?? qty(l.counted, g.unit)}</td><td /><td className="r">{lotDiff(l)}</td><td className="mute">{l.why}</td>
              </tr>
            ))}
          </Fragment>
        );
      })}
    </Table>
  );
}
