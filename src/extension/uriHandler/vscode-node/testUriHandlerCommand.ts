/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import * as vscode from 'vscode';
import { ILogService } from '../../../platform/log/common/logService';
import { IDisposable } from '../../../util/vs/base/common/lifecycle';

/**
 * Registers a test command that directly tests the URI handler
 * by calling it programmatically, bypassing URI routing issues.
 */
export function registerUriHandlerTestCommand(logService: ILogService): IDisposable {
	return vscode.commands.registerCommand('github.copilot.testUriHandler', async (sessionId?: string) => {
		logService.info('\ud83e\uddea Test URI Handler: Command invoked');

		if (!sessionId) {
			sessionId = await vscode.window.showInputBox({
				prompt: 'Enter Session ID to test (or leave empty for test-123)',
				value: 'test-123'
			});
		}

		if (!sessionId) {
			vscode.window.showWarningMessage('Test cancelled - no session ID provided');
			return;
		}

		const testUri = `vscode://github.copilot-chat/open-agent?sessionId=${encodeURIComponent(sessionId)}&source=test-command`;
		logService.info(`\ud83e\uddea Test URI Handler: Opening URI: ${testUri}`);

		vscode.window.showInformationMessage(`\ud83e\uddea Testing URI handler with session: ${sessionId}`);

		try {
			// Try to open the URI using VS Code's external opening mechanism
			// This should route to the registered URI handler
			const uri = vscode.Uri.parse(testUri);
			await vscode.env.openExternal(uri);

			logService.info('\u2705 Test URI Handler: URI opened successfully');
			vscode.window.showInformationMessage(
				`URI sent to handler! Check Output panel (View → Output → "GitHub Copilot Chat") for results.`,
				'Open Output'
			).then(action => {
				if (action === 'Open Output') {
					vscode.commands.executeCommand('workbench.action.output.toggleOutput');
				}
			});
		} catch (error) {
			logService.error('\u274c Test URI Handler: Failed to open URI', error);
			vscode.window.showErrorMessage(`Failed to test URI: ${error}`);
		}
	});
}
