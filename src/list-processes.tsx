import { ActionPanel, Action, List, showToast, Toast, Icon, Color, confirmAlert, Alert } from "@raycast/api";
import { useState, useEffect } from "react";
import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);

interface ProcessInfo {
  name: string;
  pid: number;
  cpu: number;
  memoryMB: number;
  workingSet: number;
}

async function getProcesses(): Promise<ProcessInfo[]> {
  const { stdout } = await execAsync(
    `powershell -NoProfile -Command "Get-Process | Select-Object Name, Id, CPU, WorkingSet64 | ConvertTo-Json"`,
    { maxBuffer: 50 * 1024 * 1024 }
  );

  const data = JSON.parse(stdout);
  const processes: ProcessInfo[] = (Array.isArray(data) ? data : [data]).map((p: { Name: string; Id: number; CPU: number; WorkingSet64: number }) => ({
    name: p.Name,
    pid: p.Id,
    cpu: p.CPU || 0,
    memoryMB: Math.round((p.WorkingSet64 || 0) / 1024 / 1024),
    workingSet: p.WorkingSet64 || 0,
  }));

  return processes.sort((a, b) => b.memoryMB - a.memoryMB);
}

async function killProcess(pid: number, name: string): Promise<void> {
  await execAsync(`powershell -NoProfile -Command "Stop-Process -Id ${pid} -Force"`);
  await showToast({ style: Toast.Style.Success, title: `Killed ${name} (PID: ${pid})` });
}

export default function Command() {
  const [processes, setProcesses] = useState<ProcessInfo[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchText, setSearchText] = useState("");

  async function loadProcesses() {
    setIsLoading(true);
    try {
      const procs = await getProcesses();
      setProcesses(procs);
    } catch (error) {
      await showToast({ style: Toast.Style.Failure, title: "Failed to load processes", message: String(error) });
    }
    setIsLoading(false);
  }

  useEffect(() => {
    loadProcesses();
  }, []);

  const filteredProcesses = processes.filter((p) =>
    p.name.toLowerCase().includes(searchText.toLowerCase())
  );

  return (
    <List
      isLoading={isLoading}
      searchText={searchText}
      onSearchTextChange={setSearchText}
      searchBarPlaceholder="Filter processes..."
    >
      {filteredProcesses.map((proc) => (
        <List.Item
          key={`${proc.pid}-${proc.name}`}
          title={proc.name}
          subtitle={`PID: ${proc.pid}`}
          accessories={[
            { text: `${proc.memoryMB} MB`, icon: { source: Icon.MemoryChip, tintColor: Color.Blue } },
            { text: `CPU: ${proc.cpu.toFixed(1)}s`, icon: { source: Icon.ComputerChip, tintColor: Color.Green } },
          ]}
          actions={
            <ActionPanel>
              <Action
                title="Kill Process"
                icon={{ source: Icon.XMarkCircle, tintColor: Color.Red }}
                onAction={async () => {
                  if (await confirmAlert({
                    title: `Kill ${proc.name}?`,
                    message: `Are you sure you want to terminate process ${proc.name} (PID: ${proc.pid})?`,
                    primaryAction: { title: "Kill", style: Alert.ActionStyle.Destructive }
                  })) {
                    try {
                      await killProcess(proc.pid, proc.name);
                      await loadProcesses();
                    } catch (error) {
                      await showToast({ style: Toast.Style.Failure, title: "Failed to kill process", message: String(error) });
                    }
                  }
                }}
              />
              <Action title="Refresh" icon={Icon.ArrowClockwise} onAction={loadProcesses} shortcut={{ modifiers: ["cmd"], key: "r" }} />
            </ActionPanel>
          }
        />
      ))}
    </List>
  );
}
