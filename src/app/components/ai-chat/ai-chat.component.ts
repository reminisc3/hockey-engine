import { Component, EventEmitter, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIcon } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { AiService, ChatMessage } from '../../services/ai.service';

@Component({
  selector: 'app-ai-chat',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIcon, MatButtonModule, MatFormField, MatLabel, MatInput],
  templateUrl: './ai-chat.component.html',
  styleUrl: './ai-chat.component.scss'
})
export class AiChatComponent {
  @Output() closeChat = new EventEmitter<void>();

  draft = '';
  sending = false;
  quickPrompts = [
    'Top 5 players',
    'Best goalies',
    'Compare PHI vs EDM',
    'Recent simulated games'
  ];

  messages: ChatMessage[] = [
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Hi! I can query your HockeyEngine rosters, team ratings, franchises, and simulated games — even offline. Ask a question or pick a quick prompt below.',
      source: 'local-mcp',
      toolUsed: 'ready',
      timestamp: new Date()
    }
  ];

  constructor(private ai: AiService) {}

  async send(text?: string): Promise<void> {
    const prompt = (text ?? this.draft).trim();
    if (!prompt || this.sending) return;

    this.draft = '';
    this.messages.push({
      id: crypto.randomUUID(),
      role: 'user',
      text: prompt,
      timestamp: new Date()
    });

    this.sending = true;
    try {
      const reply = await this.ai.sendMessage(prompt, this.messages);
      this.messages.push(reply);
    } finally {
      this.sending = false;
    }
  }
}
