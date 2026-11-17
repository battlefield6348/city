import type { IssueStatus, IssueType } from './issues';
export interface DeploymentEnvironment { id: number; name: string; url: string }
export interface DeploymentState { epic_key: string | null; environments: DeploymentEnvironment[]; not_required?: boolean; environment_ids: number[]; deployed_at?: Record<number, string> }
export interface DeployedIssue { key: string; epic_key?: string; summary: string; type: IssueType; status: IssueStatus; assignee_id: number | null; not_required?: boolean; environment_ids: number[]; deployed_at?: Record<number, string> }
export interface DeploymentTracking { environments: DeploymentEnvironment[]; issues: DeployedIssue[] }

export interface DeploymentGroup extends DeploymentTracking { key: string; summary: string }
