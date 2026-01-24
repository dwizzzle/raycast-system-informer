/// <reference types="@raycast/api">

/* 🚧 🚧 🚧
 * This file is auto-generated from the extension's manifest.
 * Do not modify manually. Instead, update the `package.json` file.
 * 🚧 🚧 🚧 */

/* eslint-disable @typescript-eslint/ban-types */

type ExtensionPreferences = {}

/** Preferences accessible in all the extension's commands */
declare type Preferences = ExtensionPreferences

declare namespace Preferences {
  /** Preferences accessible in the `list-processes` command */
  export type ListProcesses = ExtensionPreferences & {}
  /** Preferences accessible in the `kill-process` command */
  export type KillProcess = ExtensionPreferences & {}
  /** Preferences accessible in the `system-stats` command */
  export type SystemStats = ExtensionPreferences & {}
  /** Preferences accessible in the `open-system-informer` command */
  export type OpenSystemInformer = ExtensionPreferences & {}
}

declare namespace Arguments {
  /** Arguments passed to the `list-processes` command */
  export type ListProcesses = {}
  /** Arguments passed to the `kill-process` command */
  export type KillProcess = {}
  /** Arguments passed to the `system-stats` command */
  export type SystemStats = {}
  /** Arguments passed to the `open-system-informer` command */
  export type OpenSystemInformer = {}
}

