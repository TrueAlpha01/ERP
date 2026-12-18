import { reconciliationAgent } from './reconciliation-agent.js';
import { extensionManager } from '../extension-manager.js';

// Agent Manager - coordinates all autonomous agents
export class AgentManager {
  constructor() {
    this.agents = {
      reconciliation: reconciliationAgent
    };
    this.initialized = false;
  }

  // Initialize all enabled agents
  initialize() {
    if (this.initialized) return;

    console.log('Initializing AI Agents...');

    // Start reconciliation agent if enabled
    if (extensionManager.isEnabled('ai-reconciliation')) {
      reconciliationAgent.start();
    }

    this.initialized = true;
    console.log('AI Agents initialized');
  }

  // Shutdown all agents
  shutdown() {
    console.log('Shutting down AI Agents...');

    Object.values(this.agents).forEach(agent => {
      if (agent.stop) agent.stop();
    });

    this.initialized = false;
  }

  // Get agent status
  getStatus() {
    const status = {};

    Object.entries(this.agents).forEach(([name, agent]) => {
      status[name] = {
        active: agent.isActive || false,
        enabled: extensionManager.isEnabled(`ai-${name}`)
      };
    });

    return status;
  }

  // Restart agents based on extension changes
  refreshAgents() {
    console.log('Refreshing agents based on extension changes...');

    // Stop all agents first
    this.shutdown();

    // Re-initialize
    this.initialize();
  }
}

// Singleton instance
export const agentManager = new AgentManager();

// Auto-initialize on module load (server-side)
if (typeof window === 'undefined') {
  // Delay initialization to allow extensions to load
  setTimeout(() => {
    agentManager.initialize();
  }, 1000);
}