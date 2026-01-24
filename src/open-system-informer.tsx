import { open } from "@raycast/api";

const SYSTEM_INFORMER_PATH = "C:\\Program Files\\SystemInformer\\SystemInformer.exe";

export default async function Command() {
  await open(SYSTEM_INFORMER_PATH);
}
