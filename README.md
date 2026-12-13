# SubPlot
一个计算订阅费用的工具，解决生活中复杂的分段计费问题，并在用户提供订阅时间的情况下，提供最优解。

SubPlot compares subscription costs over time, including introductory pricing, renewals, billing periods, free months, and deductions. Plans are stored locally in the browser.

## Development

```powershell
npm install
npm run dev
```

## Windows installer

```powershell
npm run dist:win
```

The NSIS installer is written to `release/SubPlot-Setup-1.0.0-x64.exe`.

## Checks

```powershell
npm run lint
npm run build
```
