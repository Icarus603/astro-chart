<script lang="ts">
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import { open, ask } from "@tauri-apps/plugin-dialog";
  import { app } from "$lib/state.svelte";
  import { api } from "$lib/api";
  import { exportPeopleJson, importPeopleText } from "$lib/io";
  import { saveText } from "$lib/exporter";
  import { SIGN_NAMES, glyph, bodyName } from "$lib/labels";
  import PersonForm from "$lib/components/PersonForm.svelte";
  import type { Chart, Person } from "$lib/types";

  let editing = $state<Person | null | "new">(page.url.searchParams.get("new") ? "new" : null);
  let filter = $state("");
  let tag = $state("");
  let sort = $state<"name" | "birth" | "updated">("updated");
  let triads = $state<Record<string, { k: string; v: string }[]>>({});

  const tags = $derived([...new Set(app.people.flatMap((p) => p.tags))]);
  const list = $derived(
    app.people
      .filter((p) => (!filter || p.name.includes(filter) || p.note.includes(filter) || p.place.name.includes(filter)) && (!tag || p.tags.includes(tag)))
      .toSorted((a, b) =>
        sort === "name" ? a.name.localeCompare(b.name, "zh-Hant")
          : sort === "birth" ? `${a.birth.year}-${a.birth.month}-${a.birth.day}`.localeCompare(`${b.birth.year}-${b.birth.month}-${b.birth.day}`)
          : b.updatedAt.localeCompare(a.updatedAt)),
  );

  $effect(() => {
    for (const p of app.people) {
      if (triads[p.id]) continue;
      app.chart(p.birth).then((c: Chart) => {
        const s = (k: string) => { const b = c.bodies.find((x) => x.key === k); return b ? SIGN_NAMES[b.sign] : "—"; };
        triads[p.id] = [{ k: "sun", v: s("sun") }, { k: "moon", v: c.timeKnown ? s("moon") : s("moon") + "？" }, { k: "asc", v: c.timeKnown ? s("asc") : "未知" }];
      }).catch(() => {});
    }
  });

  async function importFile() {
    const path = await open({ multiple: false, filters: [{ name: "人物資料", extensions: ["json", "csv"] }] });
    if (!path) return;
    try {
      const n = await importPeopleText(await api.readTextFile(path as string), path as string);
      app.notify(`已匯入 ${n} 位人物`);
    } catch (e) {
      app.notify(`匯入失敗：${e}`, "error");
    }
  }
  async function remove(p: Person) {
    if (!(await ask(`確定刪除「${p.name}」？這筆資料會從人物庫移除（上一版人物庫仍保留在備份檔）。`, { title: "刪除人物", kind: "warning", okLabel: "刪除", cancelLabel: "取消" }))) return;
    await app.remove(p.id);
  }
  function openChart(p: Person) {
    app.currentId = p.id;
    goto("/chart");
  }
  const fmtBirth = (p: Person) =>
    `${p.birth.year}-${String(p.birth.month).padStart(2, "0")}-${String(p.birth.day).padStart(2, "0")} ${p.birth.timePrecision === "unknown" ? "時間未知" : `${String(p.birth.hour).padStart(2, "0")}:${String(p.birth.minute).padStart(2, "0")}${p.birth.timePrecision === "approx" ? "（約）" : ""}`}`;
</script>

<div class="page fade-in">
  <div class="page-head">
    <div>
      <h1>人物庫</h1>
      <span class="en">People</span>
    </div>
    <span class="spacer"></span>
    <button class="ghost" onclick={importFile}>匯入</button>
    <button class="ghost" onclick={() => saveText("人物庫備份.json", exportPeopleJson(), "json")} disabled={!app.people.length}>匯出備份</button>
    <button class="primary" onclick={() => (editing = "new")}>新增人物</button>
  </div>

  {#if editing}
    <div class="card fade-in" style="margin-bottom:24px">
      <h3>{editing === "new" ? "新增人物" : `編輯：${editing.name}`}</h3>
      <PersonForm
        person={editing === "new" ? null : editing}
        onsaved={(p) => { editing = null; app.currentId = p.id; }}
        oncancel={() => (editing = null)} />
    </div>
  {/if}

  {#if app.people.length === 0 && !editing}
    <div class="empty">
      <h2>從你自己的星盤開始</h2>
      <p>輸入出生日期、時間與城市，星盤會在這台電腦上計算，資料不會上傳。</p>
      <button class="primary" onclick={() => (editing = "new")}>新增第一個人</button>
      <p class="small muted" style="margin-top:18px">也可以把 JSON 或 CSV 檔拖進視窗匯入。</p>
    </div>
  {:else}
    <div class="row wrap" style="margin-bottom:14px">
      <input placeholder="搜尋名字、地點、備註" bind:value={filter} style="width:240px" />
      <button class="chip" class:on={!tag} onclick={() => (tag = "")}>全部</button>
      {#each tags as t (t)}<button class="chip" class:on={tag === t} onclick={() => (tag = tag === t ? "" : t)}>{t}</button>{/each}
      <span class="spacer"></span>
      <select bind:value={sort}>
        <option value="updated">最近更新</option>
        <option value="name">名字</option>
        <option value="birth">出生日期</option>
      </select>
    </div>
    <div class="people">
      {#each list as p (p.id)}
        <div class="card person" class:current={app.currentId === p.id}>
          <div>
            <div class="name-row"><span class="name display">{p.name}</span>{#if p.self}<span class="tag gold">我</span>{/if}</div>
            <div class="meta">{fmtBirth(p)}，{p.place.name || "未知地點"}</div>
          </div>
          <div class="triad">
            {#each triads[p.id] ?? [] as t (t.k)}
              <div class="tcell">
                <span class="tl"><span class="glyph gold">{glyph(t.k)}</span>{bodyName(t.k)}</span>
                <span class="tv">{t.v}</span>
              </div>
            {/each}
          </div>
          {#if p.tags.length}
            <div class="row wrap tags">{#each p.tags as t (t)}<span class="tag">{t}</span>{/each}</div>
          {/if}
          <div class="row actions">
            <button class="primary" onclick={() => openChart(p)}>開啟星盤</button>
            <button class="ghost" onclick={() => (editing = p)}>編輯</button>
            <span class="spacer"></span>
            <button class="ghost danger" onclick={() => remove(p)}>刪除</button>
          </div>
        </div>
      {/each}
    </div>
  {/if}
</div>

<style>
  .people { display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: 20px; }
  .person { display: flex; flex-direction: column; gap: 18px; transition: border-color .2s; }
  .person.current { border-color: var(--gold-dim); }
  .name-row { display: flex; align-items: center; gap: 10px; height: 34px; }
  .name-row .tag { flex: none; height: 22px; box-sizing: border-box; display: inline-flex; align-items: center; padding-top: 0; padding-bottom: 0; }
  .name { font-size: 28px; -webkit-text-stroke: .3px currentColor; color: var(--gold-2); line-height: 1.2; }
  .meta { margin-top: 6px; color: var(--text-2); font-size: var(--fs-small); font-variant-numeric: tabular-nums; }
  .triad { display: grid; grid-template-columns: repeat(3, 1fr); border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); }
  .tcell { display: flex; flex-direction: column; gap: 4px; padding: 12px 0 12px 14px; border-left: 1px solid var(--line); }
  .tcell:first-child { border-left: 0; padding-left: 0; }
  .tl { font-size: var(--fs-note); color: var(--muted); display: flex; align-items: baseline; gap: 2px; }
  .tv { font-family: var(--display); font-size: 22px; color: var(--gold-2); -webkit-text-stroke: .25px currentColor; line-height: 1.2; }
  .tags { gap: 6px; }
  .actions { margin-top: 2px; }
</style>
