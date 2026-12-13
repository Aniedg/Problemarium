<template>
	<div class="p-fairy-panel">
		<input
			v-model="query"
			type="search"
			class="form-control form-control-sm mb-2"
			:placeholder="pt('searchFairyPlaceholder')"
		>

		<div class="d-flex gap-1 mb-2" role="group" aria-label="Fairy piece colour">
			<button
				type="button"
				class="p-btn p-btn-sm flex-grow-1"
				:class="{ 'p-btn-primary': color === 'w' }"
				@click="color = 'w'"
			>
				{{ pt("white") }}
			</button>
			<button
				type="button"
				class="p-btn p-btn-sm flex-grow-1"
				:class="{ 'p-btn-primary': color === 'b' }"
				@click="color = 'b'"
			>
				{{ pt("black") }}
			</button>
			<button
				type="button"
				class="p-btn p-btn-sm flex-grow-1"
				:class="{ 'p-btn-primary': color === 'n' }"
				@click="color = 'n'"
			>
				{{ pt("neutral") }}
			</button>
		</div>

		<div v-if="status.selection" class="p-meta-tag d-flex align-items-center justify-content-between gap-1 mb-2">
			<span class="text-truncate">{{ pt("placing") }} <code class="p-mono">{{ status.selection }}</code></span>
			<button type="button" class="p-link-btn" @click="clearSelection">{{ pt("done") }}</button>
		</div>

		<!-- Recently used -->
		<div v-if="recentEntries.length && !query.trim()" class="mb-2">
			<div class="p-meta-tag mb-1">{{ pt("recent") }}</div>
			<div class="d-flex flex-wrap gap-1">
				<button
					v-for="item in recentEntries"
					:key="`recent-${item.fenKey}-${item.popeyeCode}`"
					type="button"
					class="p-btn p-btn-sm"
					style="padding: 0.15rem 0.35rem; height: 26px;"
					:class="{ 'p-btn-primary': status.selection === formatToken(item.fenKey) }"
					:title="`${item.name} (${item.popeyeCode})`"
					@click="pickEntry(item)"
				>
					<img
						:fen="formatToken(item.fenKey)"
						data-w="1"
						data-h="1"
						data-border="0"
						data-size="18"
						style="width: 18px; height: 18px;"
					>
					<span>{{ item.popeyeCode }}</span>
				</button>
			</div>
		</div>

		<!-- Searchable list -->
		<div v-if="filteredEntries.length" class="p-fairy-list">
			<div
				v-for="item in filteredEntries"
				:key="`${item.fenKey}-${item.popeyeCode}`"
				class="p-fairy-item"
				:class="{ active: status.selection === formatToken(item.fenKey) }"
				@click="pickEntry(item)"
			>
				<img
					:fen="formatToken(item.fenKey)"
					data-w="1"
					data-h="1"
					data-border="0"
					data-size="24"
					style="width: 24px; height: 24px; flex-shrink: 0;"
				>
				<div class="min-w-0 flex-grow-1">
					<div class="fw-semibold text-truncate">{{ item.name }}</div>
					<div class="p-meta-tag p-mono d-flex align-items-center justify-content-between gap-1">
						<span>{{ item.popeyeCode }} &middot; {{ formatToken(item.fenKey) }}</span>
						<button
							v-if="mappingState(item) !== 'active'"
							type="button"
							class="p-link-btn"
							style="font-size: 0.7rem;"
							title="Bind this Popeye code to its FEN token"
							@click.stop="bindMapping(item)"
						>
							{{ mappingState(item) === "conflict" ? "Bind" : "Map" }}
						</button>
					</div>
				</div>
			</div>
		</div>
		<div v-else class="p-meta-tag py-2 text-center">
			No match for "{{ query }}".
		</div>
	</div>
</template>

<script setup lang="ts">
	import { computed, ref } from "vue";

	import { noEditing, status, store } from "app/store";
	import { drawTemplate } from "app/view/render";
	import { pt } from "app/tools/library/i18n";
	import {
		formatFairyToken,
		getFairyCatalog,
		getFairyMappingState,
	} from "app/tools/library/fairyCatalog";

	import type { FairyColor, FairyPieceEntry } from "app/tools/library/fairyCatalog";

	const RECENT_KEY = "problemarium_recent_fairy_v1";
	const MAX_RECENT = 6;
	const DEFAULT_DISPLAY_LIMIT = 40;

	const query = ref("");
	const color = ref<FairyColor>("w");
	const catalog = getFairyCatalog();
	const recentCodes = ref<string[]>(loadRecent());

	function loadRecent(): string[] {
		try {
			const raw = localStorage.getItem(RECENT_KEY);
			return raw ? JSON.parse(raw) : [];
		} catch {
			return [];
		}
	}

	function pushRecent(popeyeCode: string): void {
		const next = [popeyeCode, ...recentCodes.value.filter(c => c !== popeyeCode)].slice(0, MAX_RECENT);
		recentCodes.value = next;
		try {
			localStorage.setItem(RECENT_KEY, JSON.stringify(next));
		} catch {
			// Ignore storage quota errors
		}
	}

	const recentEntries = computed(() =>
		recentCodes.value
			.map(code => catalog.find(e => e.popeyeCode === code))
			.filter((e): e is FairyPieceEntry => Boolean(e))
	);

	const filteredEntries = computed(() => {
		const q = query.value.trim().toLowerCase();
		if(!q) return catalog.slice(0, DEFAULT_DISPLAY_LIMIT);
		return catalog.filter(e =>
			e.name.toLowerCase().includes(q) ||
			e.popeyeCode.toLowerCase().includes(q) ||
			e.fenKey.toLowerCase().includes(q)
		);
	});

	function formatToken(fenKey: string): string {
		return formatFairyToken(fenKey, color.value);
	}

	function mappingState(item: FairyPieceEntry): "active" | "conflict" | "unmapped" {
		return getFairyMappingState(item.fenKey, item.popeyeCode, store.popeye.pieceMap);
	}

	function bindMapping(item: FairyPieceEntry): void {
		store.popeye.pieceMap[item.fenKey.toUpperCase()] = item.popeyeCode;
	}

	function clearSelection(): void {
		status.selection = null;
		drawTemplate([]);
	}

	function pickEntry(item: FairyPieceEntry): void {
		if(noEditing()) return;
		const token = formatToken(item.fenKey);
		pushRecent(item.popeyeCode);
		if(mappingState(item) === "unmapped") {
			bindMapping(item);
		}
		status.selection = status.selection === token ? null : token;
		drawTemplate([]);
	}
</script>
