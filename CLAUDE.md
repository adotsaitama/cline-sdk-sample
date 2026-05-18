CLINE SDKを用いたサンプルアプリケーションを作ります。

仕様は次の通りです

オーケストレーターはタスクの計画およびサブエージェントのタスクの割り振りを行います。アナリストはサブエージェントとして、各タスクを実行し、その成果物を記録します。アグリゲーターはサブエージェントの成果物を集計し、最終成果物に仕上げます。これが基本的なエージェント構成とします。今、与えられたプロンプトに対して、オーケストレーターが計画し、サブエージェントがタスクを実施し、アグリゲーターが最終成果物を仕上げるというマルチエージェントシステムを作ってください。このエージェントはタスクボードを経由したコミュニケーションをする設計とします。


実行するにあたり、まず設計を提示してください。また質問があれば私にしてください。



❯ CLINE SDKは下記です。
  https://docs.cline.bot/sdk/overview


上記以外のマニュアルページは下記です。
https://docs.cline.bot/sdk/architecture/hub-spoke
https://docs.cline.bot/sdk/architecture/overview
https://docs.cline.bot/sdk/clinecore
https://docs.cline.bot/sdk/events
https://docs.cline.bot/sdk/examples
https://docs.cline.bot/sdk/guides/building-an-agent
https://docs.cline.bot/sdk/guides/going-to-production
https://docs.cline.bot/sdk/guides/multi-agent-teams
https://docs.cline.bot/sdk/guides/permission-handling
https://docs.cline.bot/sdk/guides/scheduled-agents
https://docs.cline.bot/sdk/model-providers
https://docs.cline.bot/sdk/overview
https://docs.cline.bot/sdk/reference/agent
https://docs.cline.bot/sdk/reference/cline-core
https://docs.cline.bot/sdk/reference/events
https://docs.cline.bot/sdk/reference/gateway
https://docs.cline.bot/sdk/reference/tools-api
https://docs.cline.bot/sdk/reference/types

またウェブページは下記コマンドで簡単にMarkdown形式で取得できるので積極的に活用してください

```
markitdown https://example.com/
```


言語はTypeScriptで良いです。

サンプルプロンプトとしては今日のYahooニュースの記事タイトルからどのような一日だったのかをサマリするタスクとしましょう。

タスクの数は動的拡張で


なお、本番作業としてはプログラムの開発コードから設計ドキュメントを書き起こすことです。
必要に応じて実機環境にもアクセスさせることも行いたいです

このようなユースケースにおいてどのようなエージェント構成にするのが良いとおもいますか？