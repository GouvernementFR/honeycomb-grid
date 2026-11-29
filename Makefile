# honeycomb-grid : génération de dist/ et maintenance de la démo (docs/)
#   make help pour la liste des commandes

NODE ?= node
PORT ?= 8000
DSFR_VERSION ?=
PROJECT ?=
# transmis aux commandes par l'environnement : jamais insérés tels quels dans une ligne de shell
export PORT PROJECT DSFR_VERSION

.DEFAULT_GOAL := help
.PHONY: help install build check lint typecheck test test-unit test-browser ci secrets serve dsfr

help: ## Affiche cette aide
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN{FS=":.*## "}{printf "  make %-13s %s\n", $$1, $$2}'

install: ## Installe les outils de développement et Chromium pour les tests
	npm ci --ignore-scripts
	npx playwright install chromium

build: ## Régénère dist/ et les copies de docs/ à partir de src/
	$(NODE) scripts/build.mjs

check: ## Vérifie que dist/ et docs/ sont à jour (échoue sinon ; utilisable en CI)
	$(NODE) scripts/build.mjs --check

lint: ## Analyse le code (ESLint, règles de sécurité comprises)
	npx eslint . --max-warnings 0

typecheck: ## Vérifie les types TypeScript (honeycomb-grid.d.ts, Honeycomb.tsx)
	npx tsc -p tsconfig.json

test-unit: ## Tests unitaires (Node, sans navigateur)
	$(NODE) --test 'tests/unit/*.test.js'

test-browser: build ## Tests navigateur Playwright (PROJECT=chromium|firefox|webkit|mobile, tous par défaut)
	npx playwright test $(if $(PROJECT),--project="$$PROJECT")

test: test-unit test-browser ## Tous les tests

ci: lint typecheck check test-unit ## Ce que vérifie la CI, hors navigateurs
	shellcheck scripts/*.sh

secrets: ## Recherche de secrets dans tout l'historique Git (gitleaks doit être installé)
	@command -v gitleaks >/dev/null || { echo "gitleaks absent : https://github.com/gitleaks/gitleaks/releases" >&2; exit 1; }
	gitleaks git --redact --verbose --exit-code 1 .

serve: build ## Sert la démo sur http://localhost:8000 (autre port : PORT=…)
	python3 -m http.server "$$PORT" --bind 127.0.0.1 -d docs

dsfr: ## Change la version du DSFR de la démo et recalcule les SRI (make dsfr DSFR_VERSION=1.15.4)
	@test -n "$$DSFR_VERSION" || { echo "Précisez la version : make dsfr DSFR_VERSION=1.15.4" >&2; exit 1; }
	sh scripts/update-dsfr.sh "$$DSFR_VERSION"
