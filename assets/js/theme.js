// 主题系统
const THEMES = {
    LIGHT: 'light',
    DARK: 'dark',
    SYSTEM: 'system'
};

class ThemeManager {
    constructor() {
        this.currentTheme = localStorage.getItem('atlas-theme') || THEMES.DARK;
        this.init();
    }

    init() {
        const preset = document.documentElement.getAttribute('data-theme');
        if (!localStorage.getItem('atlas-theme') && (preset === THEMES.LIGHT || preset === THEMES.DARK)) {
            this.currentTheme = preset;
            this.updateThemeClass(preset);
        } else {
            this.applyTheme(this.currentTheme, false);
        }
        this.setupListeners();
    }

    setupListeners() {
        // 系统主题变化监听
        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
            if (this.currentTheme === THEMES.SYSTEM) {
                this.updateThemeClass(e.matches ? THEMES.DARK : THEMES.LIGHT);
            }
        });
    }

    applyTheme(theme, persist = true) {
        this.currentTheme = theme;
        if (persist) {
            localStorage.setItem('atlas-theme', theme);
        }

        if (theme === THEMES.SYSTEM) {
            const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
            this.updateThemeClass(isDark ? THEMES.DARK : THEMES.LIGHT);
        } else {
            this.updateThemeClass(theme);
        }
    }

    updateThemeClass(theme) {
        document.documentElement.classList.remove('light-theme', 'dark-theme');
        document.documentElement.classList.add(`${theme}-theme`);
        document.documentElement.setAttribute('data-theme', theme);
        if (document.body) {
            document.body.classList.toggle('dark-theme', theme === THEMES.DARK);
            document.body.classList.toggle('atlas-settings-light', theme === THEMES.LIGHT);
        }
    }

    switchTheme(theme) {
        this.applyTheme(theme);
        this.updateThemeButtons();
    }

    updateThemeButtons() {
        document.querySelectorAll('.theme-switch').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.theme === this.currentTheme);
        });
    }

    getCurrentTheme() {
        return this.currentTheme;
    }
}

// 初始化主题管理器
const themeManager = new ThemeManager();

// 导出
window.atlasTheme = themeManager;

// DOM 加载完成后设置按钮
document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.theme-switch').forEach(button => {
        button.addEventListener('click', () => {
            const theme = button.dataset.theme;
            themeManager.switchTheme(theme);
        });
    });

    themeManager.updateThemeButtons();
});
