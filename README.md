# Cline SDK Multi-Agent System

[Cline SDK](https://docs.cline.bot/sdk/overview) を使ったマルチエージェントシステムのサンプル実装です。
オーケストレーター・アナリスト・アグリゲーターの3役割がタスクボードを介して協調し、与えられたミッションを並列処理で実行します。

---

## アーキテクチャ

```text
mission.md
    │
    ▼
┌─────────────────────┐
│    Orchestrator     │  ミッションをサブタスクに分解し、タスクボードへ登録
└──────────┬──────────┘
           │ create_task × N
           ▼
┌─────────────────────┐
│     Task Board      │  エージェント間の唯一の共有状態（JSONファイルに永続化）
└──────────┬──────────┘
   ┌───────┴───────┐
   ▼               ▼
┌────────┐     ┌────────┐   ワーカープール方式（固定3体）で
│Analyst │ ... │Analyst │   pending タスクを並列に取得・実行
└────────┘     └────────┘
   │               │
   └───────┬───────┘
           ▼
┌─────────────────────┐
│     Aggregator      │  全成果物を収集し、最終ファイルを output/final/ へ出力
└─────────────────────┘
```

### エージェントの役割

| エージェント | モデル | 役割 |
| --- | --- | --- |
| **Orchestrator** | claude-haiku-4-5 | `mission.md` を読み、サブタスクを設計してタスクボードへ登録する |
| **Analyst** × 3 | claude-haiku-4-5 | タスクボードから未着手タスクを取得・実行し、結果を記録する（ワーカープール） |
| **Aggregator** | claude-haiku-4-5 | 全アナリストの成果物を集約し、最終出力ファイルを生成する |

### タスクボード

エージェント間の通信は**タスクボードのみ**を経由します。エージェント同士が直接やり取りすることはありません。

タスクの状態遷移:

```text
pending → in_progress → completed
                      → failed
```

---

## ディレクトリ構成

```text
.
├── prompts/                    # プロンプト定義（利用者が編集）
│   ├── mission.md              # 実行するミッション（起動時に読み込む）
│   ├── common/                 # 全エージェントに適用される共通ルール
│   │   ├── base.md             # 基本行動原則
│   │   └── task_board.md       # タスクボード操作プロトコル
│   ├── orchestrator/           # オーケストレーター用プロンプト
│   │   ├── system.md           # 役割・タスク設計方針
│   │   └── yahoo_urls.md       # 使用可能なURL一覧（サンプル用）
│   ├── analyst/                # アナリスト用プロンプト
│   │   ├── system.md           # 役割・ループ処理の定義
│   │   └── analysis_guide.md   # 分析・成果物フォーマット
│   └── aggregator/             # アグリゲーター用プロンプト
│       ├── system.md           # 役割・出力方針
│       └── synthesis_format.md # 出力ファイルの定義
│
├── src/                        # 実装（タスクに依存しない汎用コード）
│   ├── main.ts                 # エントリポイント・3フェーズ制御
│   ├── agents/
│   │   ├── orchestrator.ts     # オーケストレーターエージェント
│   │   ├── analyst.ts          # アナリストエージェント
│   │   └── aggregator.ts       # アグリゲーターエージェント
│   ├── taskboard/
│   │   ├── types.ts            # Task・TaskStatus 型定義
│   │   ├── board.ts            # TaskBoard クラス（永続化・状態管理）
│   │   └── tools.ts            # エージェント向け createTool() 定義
│   ├── prompts/
│   │   └── loader.ts           # PromptLoader（プロンプトファイルを合成）
│   └── output/
│       └── manager.ts          # OutputManager（成果物ファイルの書き出し）
│
└── output/                     # 実行時に自動生成
    ├── task-board.json          # タスクボード永続化（実行中のみ存在、完了後削除）
    ├── tasks/
    │   ├── task-001.md          # アナリスト中間成果物（タスクごと）
    │   └── task-002.md
    └── final/
        ├── summary.md           # アグリゲーター最終成果物（内容はプロンプトで定義）
        └── ...
```

---

## セットアップ

### 必要環境

- Node.js 22 以上
- Python 3（`markitdown` コマンドのインストールに使用）

### インストール

```bash
# Node.js 依存パッケージ
npm install

# Web取得ツール（Analyst の fetch_webpage ツールで使用）
pip install markitdown
```

### 環境変数

```bash
export ANTHROPIC_API_KEY=sk-ant-...
```

---

## 実行

```bash
# デフォルト（prompts/mission.md を使用）
npm start

# ミッションファイルを明示指定
npm start path/to/other-mission.md
```

---

## カスタマイズ

### ミッションを変更する

`prompts/mission.md` を編集するだけで別のタスクを実行できます。

```markdown
GitHubの今日のトレンドリポジトリを調査し、
技術カテゴリ別にサマリしてください。
```

### エージェントの挙動を変える

`src/` のコードを変更せず、`prompts/` 配下のファイルだけで制御できます。

| 変更したい内容 | 編集するファイル |
| --- | --- |
| 全エージェントの共通ルール | `prompts/common/*.md` |
| タスクの分割方針・使用URL | `prompts/orchestrator/*.md` |
| 分析手順・成果物フォーマット | `prompts/analyst/*.md` |
| 最終出力ファイルの構成・数 | `prompts/aggregator/synthesis_format.md` |

#### プロンプトファイルの読み込み順序

```text
prompts/{agentType}/*.md  （アルファベット順）
prompts/common/*.md       （アルファベット順、後付け）
```

ファイルを追加するだけで自動的にシステムプロンプトへ反映されます。

### 最終出力ファイルを追加・変更する

`prompts/aggregator/synthesis_format.md` に出力ファイルの名前と内容構成を記述します。
Aggregator は `save_output_file` ツールを複数回呼び出して複数ファイルを生成できます。コードの変更は不要です。

---

## 中断・再開

実行中にプロセスが終了しても、`output/task-board.json` が残っていれば途中から再開できます。

```text
[初回実行]
  Orchestrator → タスク6件作成 → task-board.json へ保存
  Analyst 並列実行 → task-001, task-002 完了 → 随時保存
  ← ここで中断（Ctrl+C など）

[再実行: npm start]
  task-board.json を読み込み
  in_progress だったタスクを pending にリセット
  completed タスクはスキップ
  残りタスクから再開 → Aggregator で最終集計
  完了後 task-board.json を削除
```

アナリストの中間成果物（`output/tasks/*.md`）は `completed` になった時点でファイルに書き出されるため、再開後もそのまま引き継がれます。

---

## ツール一覧

各エージェントが使用できるツールは `src/taskboard/tools.ts` で定義されています。

### Orchestrator

| ツール | 説明 |
| --- | --- |
| `create_task` | タスクボードにサブタスクを登録する |
| `planning_done` | 計画完了を宣言して実行を終了する |

### Analyst

| ツール | 説明 |
| --- | --- |
| `claim_next_task` | タスクボードから未着手タスクを取得する |
| `fetch_webpage` | URLをMarkdown形式で取得する（markitdown使用） |
| `complete_task` | タスクを完了としてマークし成果物を記録する |
| `submit_done` | 全タスク完了後に実行終了を宣言する |

### Aggregator

| ツール | 説明 |
| --- | --- |
| `list_completed_tasks` | 全完了タスクと成果物を取得する |
| `save_output_file` | `output/final/` に最終成果物ファイルを保存する |
| `aggregation_done` | 全ファイル保存完了を宣言して実行を終了する |
