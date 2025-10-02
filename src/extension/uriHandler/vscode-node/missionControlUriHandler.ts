/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import * as vscode from 'vscode';
import { ILogService } from '../../../platform/log/common/logService';
import { ITelemetryService } from '../../../platform/telemetry/common/telemetry';
import { CancellationToken } from '../../../util/vs/base/common/cancellation';
import { Disposable } from '../../../util/vs/base/common/lifecycle';
import { IClaudeCodeSessionService } from '../../agents/claude/node/claudeCodeSessionService';

/**
 * Handles URIs from GitHub Mission Control to open coding agent sessions in VS Code.
 *
 * Supported URI format:
 * vscode://github.copilot-chat/open-agent?sessionId=<id>&source=mission-control
 */
export class MissionControlUriHandler extends Disposable implements vscode.UriHandler {

	constructor(
		@ILogService private readonly logService: ILogService,
		@ITelemetryService private readonly telemetryService: ITelemetryService,
		@IClaudeCodeSessionService private readonly sessionService: IClaudeCodeSessionService,
	) {
		super();
		this.logService.info('🚀 MissionControlUriHandler: Constructor called - Starting initialization');
		this.logService.info('MissionControlUriHandler: Initialized');
		this._register(vscode.window.registerUriHandler(this));
		this.logService.info('✅ MissionControlUriHandler: URI handler registered successfully!');
	}

	async handleUri(uri: vscode.Uri): Promise<void> {
		this.logService.info(`MissionControlUriHandler: Received URI ${uri.toString()}`);

		// Show immediate feedback that URI was received
		vscode.window.showInformationMessage(`🔗 Mission Control URI received: ${uri.path}`);

		// Parse the URI path and query parameters
		const path = uri.path;
		const queryParams: Record<string, string> = {};
		if (uri.query) {
			uri.query.split('&').forEach(pair => {
				const [key, value] = pair.split('=');
				if (key) {
					queryParams[decodeURIComponent(key)] = decodeURIComponent(value || '');
				}
			});
		}
		const sessionId = queryParams['sessionId'] || null;
		const source = queryParams['source'] || 'unknown';

		// Send telemetry
		/* __GDPR__
			"missionControl.uriHandler" : {
				"owner": "copilot-team",
				"comment": "Reports when Mission Control URI handler is invoked",
				"path": { "classification": "SystemMetaData", "purpose": "FeatureInsight", "comment": "The URI path" },
				"source": { "classification": "SystemMetaData", "purpose": "FeatureInsight", "comment": "Source of the URI (e.g., mission-control)" },
				"hasSessionId": { "classification": "SystemMetaData", "purpose": "FeatureInsight", "comment": "Whether a sessionId was provided" }
			}
		*/
		this.telemetryService.sendMSFTTelemetryEvent('missionControl.uriHandler', {
			path,
			source,
			hasSessionId: sessionId ? 'true' : 'false'
		});

		// Route to appropriate handler based on path
		switch (path) {
			case '/open-agent':
				await this.handleOpenAgent(sessionId, source);
				break;
			default:
				this.logService.warn(`MissionControlUriHandler: Unknown path ${path}`);
				vscode.window.showErrorMessage(`Unknown action: ${path}`);
		}
	}

	private async handleOpenAgent(sessionId: string | null, source: string): Promise<void> {
		if (!sessionId) {
			this.logService.error('MissionControlUriHandler: No sessionId provided');
			vscode.window.showErrorMessage('Cannot open agent session: No session ID provided');
			return;
		}

		this.logService.info(`MissionControlUriHandler: Opening agent session ${sessionId} from ${source}`);

		try {
			// Open the Chat Sessions view in the sidebar
			await vscode.commands.executeCommand('workbench.view.extension.copilot-panel-view');

			// Wait a moment for the view to open
			await new Promise(resolve => setTimeout(resolve, 100));

			// Check if session exists
			const session = await this.sessionService.getSession(sessionId, CancellationToken.None);
			if (!session) {
				this.logService.warn(`MissionControlUriHandler: Session ${sessionId} not found`);
				vscode.window.showWarningMessage(
					`Could not find coding agent session. It may have been deleted or expired.`,
					'Refresh Sessions'
				).then(action => {
					if (action === 'Refresh Sessions') {
						vscode.commands.executeCommand('github.copilot.claude.sessions.refresh');
					}
				});
				return;
			}

			// Open the session in a new chat editor
			await vscode.commands.executeCommand(
				'workbench.action.chat.openNewSessionEditor.claude-code',
				{ sessionId }
			);

			// Show success message
			vscode.window.showInformationMessage(
				`Opened coding agent session from ${source}`
			);

			this.logService.info(`MissionControlUriHandler: Successfully opened session ${sessionId}`);

		} catch (error) {
			this.logService.error(`MissionControlUriHandler: Error opening session ${sessionId}`, error);
			vscode.window.showErrorMessage(
				`Failed to open coding agent session: ${error instanceof Error ? error.message : 'Unknown error'}`
			);
		}
	}
}
