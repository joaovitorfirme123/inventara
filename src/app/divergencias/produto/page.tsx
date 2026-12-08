import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { listDivergenceAnalysesFull } from "@/data/divergence-analyses";
import { listInvestigations } from "@/data/divergence-investigations";
import { addInvestigation } from "@/app/divergencias/produto/actions";
import { getCurrentOrganizationId } from "@/lib/current-organization";
import { fmt, fmtSigned, money } from "@/lib/divergencias";
import { buildHints, buildProductHistories } from "@/lib/divergencias-produto";
import type { ProductHistory } from "@/lib/divergencias-produto";

export const metadata: Metadata = { title: "Divergências por produto" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function getParam(value: string | string[] | undefined) {
  return typeof value === "string" ? value.trim() : "";
}

const dateTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

async function ProductDetail({ history, organizationId }: { history: ProductHistory; organizationId: string }) {
  const hints = buildHints(history.points);
  const investigations = await listInvestigations(organizationId, history.cod);
  const lastCost = [...history.points].reverse().find((point) => point.cost !== null)?.cost ?? null;

  return (
    <section className="panel">
      <header>
        <span className="section-kicker">Produto</span>
        <h2>{history.description}</h2>
        <p>
          Código de barras {history.cod}
          {history.plu ? ` · PLU ${history.plu}` : ""} · {history.points.length} inventário(s) salvos
        </p>
      </header>

      <div className="inventory-table">
        <table>
          <thead>
            <tr>
              <th scope="col">Data</th>
              <th scope="col">Análise</th>
              <th scope="col">Estoque congelado</th>
              <th scope="col">Contado</th>
              <th scope="col">Diferença</th>
              <th scope="col">Valor estimado</th>
            </tr>
          </thead>
          <tbody>
            {history.points.map((point) => (
              <tr key={point.analysisId}>
                <td data-label="Data">{point.inventoryDate ?? "Sem data"}</td>
                <td data-label="Análise">{point.analysisName}</td>
                <td data-label="Estoque congelado">{fmt(point.frozen)}</td>
                <td data-label="Contado">{fmt(point.counted)}</td>
                <td data-label="Diferença"><strong>{fmtSigned(point.diff)}</strong></td>
                <td data-label="Valor estimado">
                  {point.cost === null ? "Sem custo" : money(Math.round(point.diff * point.cost * 100) / 100)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {lastCost === null && <p><small>Nenhuma análise deste produto tem custo médio, então o valor estimado fica em branco.</small></p>}

      <h3>Pistas do que conferir</h3>
      {hints.length === 0 ? (
        <p>Sem diferença no último inventário. Nenhuma pista por regra.</p>
      ) : (
        <ul>
          {hints.map((hint) => (
            <li key={hint}>{hint}</li>
          ))}
        </ul>
      )}
      <p><small>São sugestões a partir do histórico salvo, não a causa. As entradas e saídas só aparecem no ERP.</small></p>

      <h3>O que foi conferido no ERP</h3>
      {investigations.length === 0 ? (
        <p>Nenhum registro ainda.</p>
      ) : (
        <ul>
          {investigations.map((entry) => (
            <li key={entry.id}>
              <strong>{dateTime.format(entry.createdAt)}</strong>: {entry.checkedInErp}
              {entry.confirmedReason ? ` Motivo confirmado: ${entry.confirmedReason}` : ""}
            </li>
          ))}
        </ul>
      )}
      <form action={addInvestigation} className="inventory-filters">
        <input name="cod" type="hidden" value={history.cod} />
        <input name="plu" type="hidden" value={history.plu ?? ""} />
        <input name="desc" type="hidden" value={history.description} />
        <label className="inventory-search">
          <span>O que você conferiu no ERP</span>
          <textarea maxLength={2000} name="checked" required rows={3} />
        </label>
        <label className="inventory-search">
          <span>Motivo confirmado (opcional)</span>
          <textarea maxLength={2000} name="reason" rows={2} />
        </label>
        <div className="inventory-filter-actions">
          <button type="submit">Salvar registro</button>
        </div>
      </form>
    </section>
  );
}

export default async function DivergenciasProdutoPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const q = getParam(params.q);
  const cod = getParam(params.cod);
  const organizationId = await getCurrentOrganizationId();
  const analyses = q || cod ? await listDivergenceAnalysesFull(organizationId) : [];
  const matches = buildProductHistories(analyses, cod || q);
  const selected = cod ? matches.find((history) => history.cod === cod) : matches.length === 1 ? matches[0] : undefined;

  return (
    <>
      <PageHeader
        eyebrow="Análise de divergências"
        title="Divergências por produto"
        description="Histórico de cada produto nas análises salvas (data, estoque congelado, contado e diferença), com pistas do que conferir e o registro do que você verificou no ERP."
      />
      <nav className="div-tabs" aria-label="Seções de divergências">
        <Link href="/divergencias" className="div-tab">Análise</Link>
        <Link href="/divergencias/historico" className="div-tab">Histórico e comparação</Link>
        <Link href="/divergencias/produto" className="div-tab active" aria-current="page">Por produto</Link>
      </nav>

      <form className="inventory-filters panel" method="get">
        <label className="inventory-search">
          <span>Produto (PLU, código de barras ou descrição)</span>
          <input defaultValue={q} name="q" placeholder="Ex.: 7898..., banana, laranja" type="search" />
        </label>
        <div className="inventory-filter-actions">
          <button type="submit">Buscar</button>
        </div>
      </form>

      {!q && !cod && (
        <section className="panel">
          <p>Busque um produto para ver o histórico dele nas análises salvas em Histórico e comparação.</p>
        </section>
      )}

      {(q || cod) && matches.length === 0 && (
        <section className="panel">
          <p>Nenhum produto encontrado nas análises salvas. O histórico só inclui produtos de análises salvas no banco.</p>
        </section>
      )}

      {!selected && matches.length > 1 && (
        <section className="panel">
          <p>{matches.length} produtos encontrados. Escolha um:</p>
          <ul>
            {matches.map((history) => (
              <li key={history.cod}>
                <Link href={`/divergencias/produto?${new URLSearchParams({ q, cod: history.cod }).toString()}`}>
                  {history.description}
                </Link>{" "}
                <small>
                  {history.cod}
                  {history.plu ? ` · PLU ${history.plu}` : ""} · {history.points.length} inventário(s)
                </small>
              </li>
            ))}
          </ul>
        </section>
      )}

      {selected && <ProductDetail history={selected} organizationId={organizationId} />}
    </>
  );
}
