import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { getDefaultRecountDays, getRecountRows } from "@/data/recount";
import type { RecountStatus } from "@/data/recount";
import { resetRecountInterval, updateRecountInterval } from "@/app/inventarios/actions";
import { requireOrganizationSessionContext } from "@/lib/session";

export const metadata: Metadata = { title: "Inventários" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const dateFormatter = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" });
const numberFormatter = new Intl.NumberFormat("pt-BR");

const statusLabels: Record<RecountStatus, string> = {
  "em-dia": "Em dia",
  "precisa-contar": "Precisa contar",
};

function getParam(value: string | string[] | undefined) {
  return typeof value === "string" ? value.trim() : "";
}

export default async function InventariosPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const query = getParam(params.q).toLowerCase();
  const section = getParam(params.section);
  const statusParam = getParam(params.status);
  const status: RecountStatus | "" =
    statusParam === "em-dia" || statusParam === "precisa-contar" ? statusParam : "";

  const session = await requireOrganizationSessionContext();
  const organizationId = session.user.organizationId;
  const canEdit = session.user.role === "OWNER";
  const [allRows, defaultDays] = await Promise.all([
    getRecountRows(organizationId),
    getDefaultRecountDays(organizationId),
  ]);

  const rows = allRows.filter(
    (row) =>
      (!section || row.section === section) &&
      (!status || row.status === status) &&
      (!query || `${row.section} ${row.group} ${row.subgroup}`.toLowerCase().includes(query)),
  );
  const sectionOptions = [...new Set(allRows.map((row) => row.section))];
  const groupedSections = Map.groupBy(rows, (row) => row.section);
  const upToDate = rows.filter((row) => row.status === "em-dia").length;
  const totalSkus = rows.reduce((total, row) => total + row.totalSkus, 0);
  const withinSkus = rows.reduce((total, row) => total + row.withinSkus, 0);

  return (
    <>
      <PageHeader
        eyebrow="Contagem"
        title="Inventários"
        description="Status de contagem por subgrupo, calculado a partir da última contagem de cada item. Um subgrupo fica em dia quando todos os itens estão dentro do prazo de recontagem."
      />

      <section className="inventory-summary" aria-label="Resumo dos inventários">
        <article>
          <span>Subgrupos em dia</span>
          <strong>{numberFormatter.format(upToDate)} de {numberFormatter.format(rows.length)}</strong>
        </article>
        <article>
          <span>Precisam contar</span>
          <strong>{numberFormatter.format(rows.length - upToDate)}</strong>
        </article>
        <article>
          <span>Itens dentro do prazo</span>
          <strong>{numberFormatter.format(withinSkus)} de {numberFormatter.format(totalSkus)}</strong>
        </article>
        <article>
          <span>Prazo padrão</span>
          <strong>{defaultDays} dias</strong>
        </article>
      </section>

      {canEdit && (
        <form action={updateRecountInterval} className="inventory-filters panel">
          <input name="section" type="hidden" value="" />
          <input name="group" type="hidden" value="" />
          <input name="subgroup" type="hidden" value="" />
          <label>
            <span>Prazo padrão de recontagem (dias)</span>
            <input defaultValue={defaultDays} max={3650} min={1} name="days" required type="number" />
          </label>
          <div className="inventory-filter-actions">
            <button type="submit">Salvar prazo padrão</button>
          </div>
        </form>
      )}

      <form
        className="inventory-filters panel"
        key={`${query}:${section}:${status}`}
        method="get"
      >
        <label className="inventory-search">
          <span>Busca</span>
          <input defaultValue={getParam(params.q)} name="q" placeholder="Grupo, subgrupo ou seção..." type="search" />
        </label>
        <label>
          <span>Seção</span>
          <select defaultValue={section} name="section">
            <option value="">Todas as seções</option>
            {sectionOptions.map((option) => (
              <option key={option}>{option}</option>
            ))}
          </select>
        </label>
        <label>
          <span>Status</span>
          <select defaultValue={status} name="status">
            <option value="">Todos</option>
            <option value="precisa-contar">Precisa contar</option>
            <option value="em-dia">Em dia</option>
          </select>
        </label>
        <div className="inventory-filter-actions">
          <button type="submit">Aplicar filtros</button>
          <Link href="/inventarios">Limpar</Link>
        </div>
      </form>

      <div className="inventory-sections">
        {Array.from(groupedSections, ([sectionName, sectionRows]) => {
          const groups = Map.groupBy(sectionRows, (row) => row.group);

          return (
            <section className="inventory-section panel" key={sectionName}>
              <header>
                <div>
                  <span className="section-kicker">Seção</span>
                  <h2>{sectionName}</h2>
                </div>
                <span>{sectionRows.length} subgrupos</span>
              </header>

              <div className="inventory-groups">
                {Array.from(groups, ([groupName, groupRows]) => (
                  <details className="inventory-group" open key={groupName}>
                    <summary>
                      <strong>{groupName}</strong>
                      <small>
                        {groupRows.length} subgrupos ·{" "}
                        {groupRows.filter((row) => row.status === "precisa-contar").length} precisam contar
                      </small>
                    </summary>

                    <div className="inventory-table">
                      <table>
                        <thead>
                          <tr>
                            <th scope="col">Subgrupo</th>
                            <th scope="col">Status</th>
                            <th scope="col">Itens no prazo</th>
                            <th scope="col">Sem data</th>
                            <th scope="col">Última contagem</th>
                            <th scope="col">Mais antiga</th>
                            <th scope="col">Prazo (dias)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {groupRows.map((row) => (
                            <tr key={`${row.section}-${row.group}-${row.subgroup}`}>
                              <td data-label="Subgrupo"><strong>{row.subgroup}</strong></td>
                              <td data-label="Status">
                                <span className={`priority-badge ${row.status === "em-dia" ? "updated" : "urgent"}`}>
                                  {statusLabels[row.status]}
                                </span>
                              </td>
                              <td data-label="Itens no prazo">
                                <Link
                                  className="inventory-drilldown-link"
                                  href={`/produtos?${new URLSearchParams({
                                    section: row.section,
                                    group: row.group,
                                    subgroup: row.subgroup,
                                    ...(row.overdueSkus > 0 ? { status: "pendente" } : {}),
                                  }).toString()}`}
                                >
                                  {numberFormatter.format(row.withinSkus)} de {numberFormatter.format(row.totalSkus)}
                                </Link>
                              </td>
                              <td data-label="Sem data">{numberFormatter.format(row.noDateSkus)}</td>
                              <td data-label="Última contagem">
                                {row.newestDate ? dateFormatter.format(row.newestDate) : "Sem data"}
                              </td>
                              <td data-label="Mais antiga">
                                {row.oldestDate ? dateFormatter.format(row.oldestDate) : "Sem data"}
                              </td>
                              <td data-label="Prazo (dias)">
                                {canEdit ? (
                                  <form action={updateRecountInterval} className="inventory-filter-actions">
                                    <input name="section" type="hidden" value={row.section} />
                                    <input name="group" type="hidden" value={row.group} />
                                    <input name="subgroup" type="hidden" value={row.subgroup} />
                                    <input aria-label={`Prazo de ${row.subgroup}`} defaultValue={row.intervalDays} max={3650} min={1} name="days" required style={{ width: "5rem" }} type="number" />
                                    <button type="submit">Salvar</button>
                                    {row.hasOwnInterval && (
                                      <button formAction={resetRecountInterval} type="submit">Usar padrão</button>
                                    )}
                                  </form>
                                ) : (
                                  <span>{row.intervalDays}{row.hasOwnInterval ? "" : " (padrão)"}</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </details>
                ))}
              </div>
            </section>
          );
        })}

        {rows.length === 0 && (
          <section className="inventory-empty panel">
            <span>0</span>
            <div>
              <h2>Nenhum subgrupo neste recorte</h2>
              <p>Limpe ou altere os filtros para visualizar outros subgrupos.</p>
              <div className="empty-actions">
                {allRows.length === 0 ? (
                  <Link className="primary-action" href="/importacoes">Importar CSV</Link>
                ) : (
                  <Link className="secondary-action" href="/inventarios">Limpar filtros</Link>
                )}
              </div>
            </div>
          </section>
        )}
      </div>
    </>
  );
}
