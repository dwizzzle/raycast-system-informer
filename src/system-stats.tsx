import { Detail, ActionPanel, Action, Icon, showToast, Toast } from "@raycast/api";
import { useState, useEffect } from "react";
import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);

interface SystemStats {
  cpuUsage: number;
  totalMemoryGB: number;
  usedMemoryGB: number;
  freeMemoryGB: number;
  memoryUsagePercent: number;
  disks: DiskInfo[];
  topProcesses: ProcessInfo[];
}

interface DiskInfo {
  drive: string;
  totalGB: number;
  freeGB: number;
  usedGB: number;
  usagePercent: number;
}

interface ProcessInfo {
  name: string;
  pid: number;
  memoryMB: number;
  cpu: number;
}

async function getSystemStats(): Promise<SystemStats> {
  const psScript = `
$cpu = (Get-CimInstance Win32_Processor | Measure-Object -Property LoadPercentage -Average).Average
$mem = Get-CimInstance Win32_OperatingSystem
$totalMem = [math]::Round($mem.TotalVisibleMemorySize / 1MB, 2)
$freeMem = [math]::Round($mem.FreePhysicalMemory / 1MB, 2)
$usedMem = $totalMem - $freeMem
$memPercent = [math]::Round(($usedMem / $totalMem) * 100, 1)

$disks = Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=3' | ForEach-Object {
  @{
    Drive = $_.DeviceID
    TotalGB = [math]::Round($_.Size / 1GB, 2)
    FreeGB = [math]::Round($_.FreeSpace / 1GB, 2)
    UsedGB = [math]::Round(($_.Size - $_.FreeSpace) / 1GB, 2)
    UsagePercent = if ($_.Size -gt 0) { [math]::Round((($_.Size - $_.FreeSpace) / $_.Size) * 100, 1) } else { 0 }
  }
}

$topProcs = Get-Process | Sort-Object WorkingSet64 -Descending | Select-Object -First 10 | ForEach-Object {
  @{
    Name = $_.Name
    PID = $_.Id
    MemoryMB = [math]::Round($_.WorkingSet64 / 1MB, 0)
    CPU = if ($_.CPU) { [math]::Round($_.CPU, 1) } else { 0 }
  }
}

@{
  CPUUsage = $cpu
  TotalMemoryGB = $totalMem
  FreeMemoryGB = $freeMem
  UsedMemoryGB = $usedMem
  MemoryUsagePercent = $memPercent
  Disks = @($disks)
  TopProcesses = @($topProcs)
} | ConvertTo-Json -Depth 3
`;

  // Encode the script as Base64 for reliable execution
  const encodedCommand = Buffer.from(psScript, "utf16le").toString("base64");
  const { stdout } = await execAsync(`powershell -NoProfile -EncodedCommand ${encodedCommand}`, {
    maxBuffer: 10 * 1024 * 1024
  });

  const data = JSON.parse(stdout);
  return {
    cpuUsage: data.CPUUsage || 0,
    totalMemoryGB: data.TotalMemoryGB,
    usedMemoryGB: data.UsedMemoryGB,
    freeMemoryGB: data.FreeMemoryGB,
    memoryUsagePercent: data.MemoryUsagePercent,
    disks: (data.Disks || []).map((d: { Drive: string; TotalGB: number; FreeGB: number; UsedGB: number; UsagePercent: number }) => ({
      drive: d.Drive,
      totalGB: d.TotalGB,
      freeGB: d.FreeGB,
      usedGB: d.UsedGB,
      usagePercent: d.UsagePercent,
    })),
    topProcesses: (data.TopProcesses || []).map((p: { Name: string; PID: number; MemoryMB: number; CPU: number }) => ({
      name: p.Name,
      pid: p.PID,
      memoryMB: p.MemoryMB,
      cpu: p.CPU,
    })),
  };
}

function getProgressBar(percent: number, width: number = 20): string {
  const filled = Math.round((percent / 100) * width);
  const empty = width - filled;
  return `[${"█".repeat(filled)}${"░".repeat(empty)}]`;
}

export default function Command() {
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  async function loadStats() {
    setIsLoading(true);
    try {
      const data = await getSystemStats();
      setStats(data);
    } catch (error) {
      await showToast({ style: Toast.Style.Failure, title: "Failed to load stats", message: String(error) });
    }
    setIsLoading(false);
  }

  useEffect(() => {
    loadStats();
  }, []);

  const markdown = stats
    ? `
# System Statistics

## CPU Usage
${getProgressBar(stats.cpuUsage)} **${stats.cpuUsage.toFixed(1)}%**

## Memory Usage
${getProgressBar(stats.memoryUsagePercent)} **${stats.memoryUsagePercent}%**

| Metric | Value |
|--------|-------|
| Total | ${stats.totalMemoryGB.toFixed(1)} GB |
| Used | ${stats.usedMemoryGB.toFixed(1)} GB |
| Free | ${stats.freeMemoryGB.toFixed(1)} GB |

## Disk Usage
${stats.disks
  .map(
    (d) => `
### ${d.drive}
${getProgressBar(d.usagePercent)} **${d.usagePercent}%** (${d.usedGB.toFixed(1)} / ${d.totalGB.toFixed(1)} GB)
`
  )
  .join("")}

## Top Processes by Memory
| Process | PID | Memory | CPU Time |
|---------|-----|--------|----------|
${stats.topProcesses.map((p) => `| ${p.name} | ${p.pid} | ${p.memoryMB} MB | ${p.cpu.toFixed(1)}s |`).join("\n")}
`
    : "Loading...";

  return (
    <Detail
      isLoading={isLoading}
      markdown={markdown}
      actions={
        <ActionPanel>
          <Action title="Refresh" icon={Icon.ArrowClockwise} onAction={loadStats} shortcut={{ modifiers: ["cmd"], key: "r" }} />
        </ActionPanel>
      }
    />
  );
}
