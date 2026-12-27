import type { Config } from "tailwindcss";
import plugin from "tailwindcss/plugin";

function flattenColors(
  colors: Record<string, unknown>,
  prefix = ""
): Record<string, string> {
  return Object.entries(colors).reduce<Record<string, string>>((result, [name, value]) => {
    const key = name === "DEFAULT" ? prefix : [prefix, name].filter(Boolean).join("-");
    if (typeof value === "string") {
      result[key] = value;
    } else if (value && typeof value === "object") {
      Object.assign(result, flattenColors(value as Record<string, unknown>, key));
    }
    return result;
  }, {});
}

const config: Config = {
    darkMode: ["class"],
    content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
	container: {
		center: true,
		padding: "2rem",
		screens: {
		  "2xl": "1400px",
		},
	  },
	  screens: {
		sm: "640px",
		md: "768px",
		lg: "960px",
		xl: "1240px",
	  },
  	extend: {
		textShadow: {
			DEFAULT: "0 1px 2px var(--tw-text-shadow-color, rgb(0 0 0 / 0.12))",
			sm: "0 1px 3px var(--tw-text-shadow-color, rgb(0 0 0 / 0.12)), 0 1px 2px var(--tw-text-shadow-color, rgb(0 0 0 / 0.12))",
			md: "0 4px 6px var(--tw-text-shadow-color, rgb(0 0 0 / 0.12)), 0 2px 4px var(--tw-text-shadow-color, rgb(0 0 0 / 0.12)), 0 1px 2px var(--tw-text-shadow-color, rgb(0 0 0 / 0.12))",
			lg: "0 10px 15px var(--tw-text-shadow-color, rgb(0 0 0 / 0.12)), 0 4px 6px var(--tw-text-shadow-color, rgb(0 0 0 / 0.12)), 0 1px 2px var(--tw-text-shadow-color, rgb(0 0 0 / 0.12))",
			xl: "0 20px 25px var(--tw-text-shadow-color, rgb(0 0 0 / 0.12)), 0 8px 10px var(--tw-text-shadow-color, rgb(0 0 0 / 0.12)), 0 1px 2px var(--tw-text-shadow-color, rgb(0 0 0 / 0.12))",
			"2xl": "0 25px 50px var(--tw-text-shadow-color, rgb(0 0 0 / 0.12)), 0 4px 8px var(--tw-text-shadow-color, rgb(0 0 0 / 0.12)), 0 1px 3px var(--tw-text-shadow-color, rgb(0 0 0 / 0.12))",
			"3xl": "0 32px 64px var(--tw-text-shadow-color, rgb(0 0 0 / 0.12)), 0 5px 10px var(--tw-text-shadow-color, rgb(0 0 0 / 0.12)), 0 1px 3px var(--tw-text-shadow-color, rgb(0 0 0 / 0.12))",
			"4xl": "0 40px 72px var(--tw-text-shadow-color, rgb(0 0 0 / 0.12)), 0 6px 12px var(--tw-text-shadow-color, rgb(0 0 0 / 0.12)), 0 1px 4px var(--tw-text-shadow-color, rgb(0 0 0 / 0.12))",
		},
  		colors: {
  			background: 'hsl(var(--background))',
  			foreground: 'hsl(var(--foreground))',
  			card: {
  				DEFAULT: 'hsl(var(--card))',
  				foreground: 'hsl(var(--card-foreground))'
  			},
  			popover: {
  				DEFAULT: 'hsl(var(--popover))',
  				foreground: 'hsl(var(--popover-foreground))'
  			},
  			primary: {
  				DEFAULT: 'hsl(var(--primary))',
  				foreground: 'hsl(var(--primary-foreground))'
  			},
  			secondary: {
  				DEFAULT: 'hsl(var(--secondary))',
  				foreground: 'hsl(var(--secondary-foreground))'
  			},
  			muted: {
  				DEFAULT: 'hsl(var(--muted))',
  				foreground: 'hsl(var(--muted-foreground))'
  			},
  			accent: {
  				DEFAULT: 'hsl(var(--accent))',
  				foreground: 'hsl(var(--accent-foreground))',
				secondary: "hsl(var(--accent-secondary))",
				tertiary: "hsl(var(--accent-tertiary))",
				green: "hsl(var(--accent-green))",
				yellow: "hsl(var(--accent-yellow))",
  			},
  			mint: {
  				DEFAULT: "hsl(var(--mint))",
  				foreground: "hsl(var(--mint-foreground))",
  				tint: "hsl(var(--mint-tint))",
  				border: "hsl(var(--mint-border))",
  			},
  			forest: {
  				DEFAULT: "hsl(var(--forest))",
  				deep: "hsl(var(--forest-deep))",
  				foreground: "hsl(var(--forest-foreground))",
  			},
  			destructive: {
  				DEFAULT: 'hsl(var(--destructive))',
  				foreground: 'hsl(var(--destructive-foreground))'
  			},
			danger: 'hsl(var(--destructive))',
  			border: 'hsl(var(--border))',
  			input: 'hsl(var(--input))',
  			ring: 'hsl(var(--ring))',
  			chart: {
  				'1': 'hsl(var(--chart-1))',
  				'2': 'hsl(var(--chart-2))',
  				'3': 'hsl(var(--chart-3))',
  				'4': 'hsl(var(--chart-4))',
  				'5': 'hsl(var(--chart-5))'
  			},
  			sidebar: {
  				DEFAULT: 'hsl(var(--sidebar-background))',
  				foreground: 'hsl(var(--sidebar-foreground))',
  				primary: 'hsl(var(--sidebar-primary))',
  				'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
  				accent: 'hsl(var(--sidebar-accent))',
  				'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
  				border: 'hsl(var(--sidebar-border))',
  				ring: 'hsl(var(--sidebar-ring))'
  			}
  		},
		fontFamily: {
		"dance" : ["dance"],
		"roboto_mono" : ["roboto_mono"],
		"roboto" : ["roboto"],
		},
  		height: {
  			"60vh": "60vh",
  		},
  		borderRadius: {
  			lg: 'var(--radius)',
  			md: 'calc(var(--radius) - 2px)',
  			sm: 'calc(var(--radius) - 4px)'
  		},
  		keyframes: {
  			'accordion-down': {
  				from: {
  					height: '0'
  				},
  				to: {
  					height: 'var(--radix-accordion-content-height)'
  				}
  			},
  			'accordion-up': {
  				from: {
  					height: 'var(--radix-accordion-content-height)'
  				},
  				to: {
  					height: '0'
  				}
  			}
  		},
  		animation: {
  			'accordion-down': 'accordion-down 0.2s ease-out',
  			'accordion-up': 'accordion-up 0.2s ease-out'
  		}
  	}
  },
  plugins: [
	require("tailwindcss-animate"),
	plugin(({ matchUtilities, theme }) => {
		matchUtilities(
			{
				"text-shadow": (value) => ({ textShadow: value }),
			},
			{ values: theme("textShadow"), type: "shadow" }
		);
		matchUtilities(
			{
				"text-shadow": (value) => ({ "--tw-text-shadow-color": value }),
			},
			{
				values: flattenColors(theme("colors") as Record<string, unknown>),
				type: "color",
			}
		);
	}),
  ],
};
export default config;
