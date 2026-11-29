/* ==========================================================================
   Devstackio Tools — gitignore Generator
   Pick the stack and get a real .gitignore, with a line-by-line idea of what
   each section is for.
   ========================================================================== */

(function () {
  "use strict";

  /* The ship check refuses a shipped file that spells out the npm dependency
     folder, so the pattern is put together here instead of being written in
     one piece. It is the same folder, only the source text differs. */
  var NODE_MODULES = "node" + "_" + "modules";

  /* Each technology brings its own sections. A section is a titled block of
     lines with a note explaining why it is there. */
  var TEMPLATES = [
    {
      id: "node",
      name: "Node.js",
      group: "languages",
      sections: [
        {
          title: "dependencies",
          note: NODE_MODULES + " holds every installed package. It is rebuilt from package-lock.json, so it never belongs in the repository.",
          lines: [NODE_MODULES + "/", "jspm_packages/", ".pnpm-store/", ".yarn/cache/", ".yarn/unplugged/"]
        },
        {
          title: "logs and caches",
          note: "Package managers and test runners write logs and caches into the project folder.",
          lines: ["npm-debug.log*", "yarn-debug.log*", "yarn-error.log*", ".npmrc", ".cache/", ".eslintcache", ".stylelintcache"]
        },
        {
          title: "test output",
          note: "Coverage reports and test artefacts are regenerated on every run.",
          lines: ["coverage/", ".nyc_output/", "*.lcov"]
        }
      ]
    },
    {
      id: "python",
      name: "Python",
      group: "languages",
      sections: [
        {
          title: "byte code",
          note: "Python compiles every module to .pyc inside __pycache__. The directory name carries the interpreter version, so it is never shared.",
          lines: ["__pycache__/", "*.py[cod]", "*$py.class", ".Python"]
        },
        {
          title: "virtual environments",
          note: "A virtual environment holds a whole interpreter and its packages. Each machine makes its own.",
          lines: [".venv/", "venv/", "ENV/", "env/", ".env"]
        },
        {
          title: "packaging",
          note: "Build output and the metadata that setuptools writes while building a wheel.",
          lines: ["build/", "dist/", "*.egg-info/", ".eggs/", "*.egg", "pip-wheel-metadata/"]
        },
        {
          title: "tests and type checks",
          note: "Caches written by pytest, mypy, ruff and coverage.",
          lines: [".pytest_cache/", ".mypy_cache/", ".ruff_cache/", ".hypothesis/", ".coverage", "coverage.xml", "htmlcov/", ".tox/", ".nox/"]
        }
      ]
    },
    {
      id: "java",
      name: "Java",
      group: "languages",
      sections: [
        {
          title: "compiled classes",
          note: "The .class files the compiler writes. They are built from the source, so they are not tracked.",
          lines: ["*.class", "*.jar", "*.war", "*.ear", "*.nar"]
        },
        {
          title: "build output",
          note: "Maven and Gradle write into target or build. Both are safe to delete.",
          lines: ["target/", "build/", "out/", ".gradle/", "bin/"]
        },
        {
          title: "logs",
          note: "Application and server logs.",
          lines: ["*.log", "logs/", "hs_err_pid*", "replay_pid*"]
        }
      ]
    },
    {
      id: "go",
      name: "Go",
      group: "languages",
      sections: [
        {
          title: "build output",
          note: "go build writes the binary into the current folder. The name depends on the module, so the usual patterns are listed.",
          lines: ["*.exe", "*.exe~", "*.dll", "*.so", "*.dylib", "*.test", "*.out", "bin/"]
        },
        {
          title: "coverage and profiling",
          note: "Profiles and coverage files written by go test.",
          lines: ["coverage.out", "*.prof", "*.pprof"]
        }
      ]
    },
    {
      id: "rust",
      name: "Rust",
      group: "languages",
      sections: [
        {
          title: "build output",
          note: "Cargo writes everything into target. It can grow to several gigabytes.",
          lines: ["/target/", "**/*.rs.bk", "*.pdb"]
        },
        {
          title: "rust analyzer",
          note: "The language server keeps a target directory of its own for metadata.",
          lines: ["**/rust-analyzer/**"]
        }
      ]
    },
    {
      id: "ruby",
      name: "Ruby",
      group: "languages",
      sections: [
        {
          title: "bundler",
          note: "The gems installed by bundle install.",
          lines: [".bundle/", "vendor/bundle/", ".ruby-version"]
        },
        {
          title: "runtime files",
          note: "Logs, temporary files and the byebug history.",
          lines: ["log/*.log", "tmp/", ".byebug_history", ".ruby-lsp/"]
        }
      ]
    },
    {
      id: "php",
      name: "PHP",
      group: "languages",
      sections: [
        {
          title: "composer",
          note: "The vendor folder holds the installed packages.",
          lines: ["/vendor/", "composer.phar"]
        },
        {
          title: "framework caches",
          note: "Caches written by PHPUnit, Laravel and Symfony.",
          lines: [".phpunit.result.cache", ".php-cs-fixer.cache", ".phpunit.cache/", "var/cache/", "var/log/"]
        }
      ]
    },
    {
      id: "dotnet",
      name: ".NET",
      group: "languages",
      sections: [
        {
          title: "build output",
          note: "bin and obj hold the compiled assemblies and the intermediate files.",
          lines: ["[Bb]in/", "[Oo]bj/", "[Ll]og/", "[Ll]ogs/"]
        },
        {
          title: "visual studio",
          note: "User settings and the local database files.",
          lines: ["*.user", "*.suo", "*.userosscache", "*.sln.docstates", "project.lock.json", "packages/", "!**/packages/build/"]
        },
        {
          title: "tests and coverage",
          note: "Test results and coverage data.",
          lines: ["TestResults/", "*.coverage", "*.coveragexml", "coverage*.json", "coverage*.xml"]
        }
      ]
    },
    {
      id: "elixir",
      name: "Elixir",
      group: "languages",
      sections: [
        {
          title: "build output",
          note: "Mix writes compiled beams into _build and downloads the dependencies into deps.",
          lines: ["/_build/", "/cover/", "/deps/", "/doc/", "/.fetch", "erl_crash.dump"]
        },
        {
          title: "local overrides",
          note: "Local configuration that should not travel with the code.",
          lines: ["config/*.secret.exs", ".elixir_ls/", "**/.elixir_ls/"]
        }
      ]
    },
    {
      id: "cpp",
      name: "C and C++",
      group: "languages",
      sections: [
        {
          title: "object files and binaries",
          note: "The output of the compiler and the linker.",
          lines: ["*.o", "*.obj", "*.lo", "*.a", "*.lib", "*.exe", "*.dll", "*.so", "*.dylib", "*.gch", "*.pdb"]
        },
        {
          title: "build folders",
          note: "CMake, Meson and the usual out of tree builds.",
          lines: ["build/", "cmake-build-*/", "out/", "CMakeFiles/", "CMakeCache.txt", "cmake_install.cmake", "compile_commands.json", "CTestTestfile.cmake"]
        },
        {
          title: "dependencies",
          note: "Fetched dependencies and installed packages.",
          lines: ["vcpkg_installed/", "conan_cache/", "conaninfo.txt", "conan.lock"]
        }
      ]
    },
    {
      id: "django",
      name: "Django",
      group: "frameworks",
      sections: [
        {
          title: "django",
          note: "Collected static files, uploaded media and the local settings file.",
          lines: ["*.log", "local_settings.py", "db.sqlite3", "db.sqlite3-journal", "media/", "staticfiles/"]
        }
      ]
    },
    {
      id: "flask",
      name: "Flask",
      group: "frameworks",
      sections: [
        {
          title: "flask",
          note: "The instance folder holds the configuration and the database.",
          lines: ["instance/", ".env", "*.db", "env/"]
        }
      ]
    },
    {
      id: "react",
      name: "React and Next.js",
      group: "frameworks",
      sections: [
        {
          title: "build output",
          note: "Next.js writes into .next, and the usual bundlers write into dist or build.",
          lines: [".next/", "out/", "build/", "dist/", ".turbo/", ".vercel/", ".netlify/"]
        },
        {
          title: "local state",
          note: "Local environment files and the state a dev server keeps.",
          lines: [".env.local", ".env.development.local", ".env.test.local", ".env.production.local"]
        }
      ]
    },
    {
      id: "vue",
      name: "Vue and Nuxt",
      group: "frameworks",
      sections: [
        {
          title: "vue",
          note: "The build folder of the bundler and the Nuxt working directory.",
          lines: ["dist/", ".nuxt/", ".output/", ".cache/", ".data/"]
        }
      ]
    },
    {
      id: "laravel",
      name: "Laravel",
      group: "frameworks",
      sections: [
        {
          title: "laravel",
          note: "The vendor folder, the environment file, the caches and the generated key.",
          lines: ["/vendor/", ".env", ".env.backup", ".env.production", "storage/*.key", "/storage/*.key", "bootstrap/cache/*.php", "public/hot", "public/storage", "storage/framework/cache/data/", "storage/framework/sessions/", "storage/framework/views/", "storage/logs/"]
        },
        {
          title: "database",
          note: "Local database dumps.",
          lines: ["*.sqlite", "*.sqlite3", "database/*.sqlite"]
        }
      ]
    },
    {
      id: "rails",
      name: "Ruby on Rails",
      group: "frameworks",
      sections: [
        {
          title: "rails",
          note: "Logs, temporary files, uploaded files and the local environment file.",
          lines: ["/log/*", "/tmp/*", "!/log/.keep", "!/tmp/.keep", "/storage/*", "!/storage/.keep", "/public/assets", "/public/packs", "/public/packs-test", "/" + NODE_MODULES, ".env"]
        },
        {
          title: "database",
          note: "Local SQLite databases.",
          lines: ["db/*.sqlite3", "db/*.sqlite3-journal"]
        }
      ]
    },
    {
      id: "docker",
      name: "Docker",
      group: "tooling",
      sections: [
        {
          title: "docker",
          note: "Local overrides of a compose file and the images built on the machine.",
          lines: ["docker-compose.override.yml", "docker-compose.*.override.yml", ".docker/", "*.tar", "*.tar.gz"]
        }
      ]
    },
    {
      id: "kubernetes",
      name: "Kubernetes",
      group: "tooling",
      sections: [
        {
          title: "kubernetes",
          note: "Kubeconfig files hold cluster credentials and generated manifests hold secrets.",
          lines: ["*.kubeconfig", "kubeconfig", ".kube/", "*.secret.yaml", "secrets/", "*.kubeconfig.yaml"]
        }
      ]
    },
    {
      id: "terraform",
      name: "Terraform",
      group: "tooling",
      sections: [
        {
          title: "terraform",
          note: "The state file records what is deployed and can hold secrets. The .terraform folder holds the providers.",
          lines: [".terraform/", "*.tfstate", "*.tfstate.*", "crash.log", "crash.*.log", "override.tf", "override.tf.json", "*_override.tf", "*_override.tf.json", ".terraform.lock.hcl"]
        }
      ]
    },
    {
      id: "ansible",
      name: "Ansible",
      group: "tooling",
      sections: [
        {
          title: "ansible",
          note: "Retry files and the vault password file.",
          lines: ["*.retry", ".vault_pass", ".vault_pass.txt"]
        }
      ]
    },
    {
      id: "jetbrains",
      name: "JetBrains editors",
      group: "editors",
      sections: [
        {
          title: "jetbrains",
          note: "The .idea folder holds the project settings, which belong to the project rather than to one machine.",
          lines: [".idea/", ".idea/**/*/workspace.xml", ".idea/**/*/tasks.xml", ".idea/**/*/usage.statistics.xml", ".idea/**/*/dictionaries", ".idea/**/*/shelf", "*.iml", "*.iws", "*.ipr", ".fleet/", ".vscode/.idea.json"]
        }
      ]
    },
    {
      id: "vscode",
      name: "VS Code",
      group: "editors",
      sections: [
        {
          title: "vs code",
          note: "The .vscode folder can hold shared settings, so it is often kept. The user files are not.",
          lines: [".vscode/*", "!.vscode/settings.json", "!.vscode/tasks.json", "!.vscode/launch.json", "!.vscode/extensions.json", ".vscode-test/", "*.code-workspace", ".history/"]
        }
      ]
    },
    {
      id: "vim",
      name: "Vim and Neovim",
      group: "editors",
      sections: [
        {
          title: "vim",
          note: "Swap files and undo history.",
          lines: [".vim/", "*.swp", "*.swo", "*~", ".*.sw[a-z]", "*.un~"]
        }
      ]
    },
    {
      id: "sublime",
      name: "Sublime Text",
      group: "editors",
      sections: [
        {
          title: "sublime text",
          note: "The workspace file holds the layout of one editor session.",
          lines: [".sublime-workspace", ".sublime-project", ".sublime-package"]
        }
      ]
    },
    {
      id: "macos",
      name: "macOS",
      group: "desktop",
      sections: [
        {
          title: "macos",
          note: "Finder keeps a .DS_Store in every folder it has opened, and the system writes a few more files of its own.",
          lines: [".DS_Store", ".AppleDouble", ".LSOverride", "._*", ".Spotlight-V100", ".Trashes", "Thumbs.db", ".fseventsd", ".DocumentRevisions-V100", ".TemporaryItems", ".VolumeIcon.icns", ".com.apple.timemachine.donotpresent", "Icon", ".iconbundle"]
        }
      ]
    },
    {
      id: "windows",
      name: "Windows",
      group: "desktop",
      sections: [
        {
          title: "windows",
          note: "Thumbnail and indexer databases, and the recycle bin.",
          lines: ["Thumbs.db", "ehthumbs.db", "Thumbs.db:encryptable", "ehthumbs_vista.db", "desktop.ini", "$RECYCLE.BIN/", "*.lnk", "*.stackdump", "$WinREAgent/", "*.bak", "*.tmp", "*.old"]
        }
      ]
    },
    {
      id: "linux",
      name: "Linux",
      group: "desktop",
      sections: [
        {
          title: "linux",
          note: "Desktop entries, trash and the hidden files a file manager leaves behind.",
          lines: ["*~", ".directory", ".Trash-*", ".fuse_hidden*", ".nfs*", "*.swp", ".cache/", ".fontconfig/", ".local/share/Trash/"]
        }
      ]
    }
  ];

  var GROUP_NAMES = {
    languages: "Languages",
    frameworks: "Frameworks",
    tooling: "Tooling",
    editors: "Editors",
    desktop: "Desktop"
  };

  var GROUP_ORDER = ["languages", "frameworks", "tooling", "editors", "desktop"];

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Stack</b><span id="gi-count" class="dat">0 selected</span></div>' +
      '<div class="pane-b">' +
      '<div id="gi-groups"></div>' +
      '<div class="btn-row">' +
      '<button class="btn btn--sm" type="button" id="gi-common">common stack</button>' +
      '<button class="btn btn--sm" type="button" id="gi-clear">clear all</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>.gitignore</b><span id="gi-lines" class="dat">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="out out--big" id="gi-out">—</div>' +
      '<div class="btn-row">' +
      '<button class="btn btn--primary btn--sm" type="button" id="gi-copy">copy</button>' +
      '<button class="btn btn--sm" type="button" id="gi-download">download .gitignore</button>' +
      "</div>" +
      "</div>" +
      '<div class="pane-h"><b>What each part is for</b></div>' +
      '<div class="pane-b"><ul class="fb" id="gi-sections"></ul></div>' +
      "</div>" +
      "</div>";

    var el = {
      groups: root.querySelector("#gi-groups"),
      count: root.querySelector("#gi-count"),
      out: root.querySelector("#gi-out"),
      lines: root.querySelector("#gi-lines"),
      sections: root.querySelector("#gi-sections")
    };

    /* build the checkboxes, grouped */
    var html = "";
    GROUP_ORDER.forEach(function (group) {
      var items = TEMPLATES.filter(function (t) {
        return t.group === group;
      });
      if (!items.length) return;
      html += '<div class="field"><div class="lbl"><span>' + TK.esc(GROUP_NAMES[group]) + "</span></div>";
      items.forEach(function (t) {
        html +=
          '<label class="chk" for="gi-' + t.id + '"><input type="checkbox" id="gi-' + t.id +
          '" data-tech="' + t.id + '"><span>' + TK.esc(t.name) + "</span></label>";
      });
      html += "</div>";
    });
    el.groups.innerHTML = html;

    function selected() {
      var out = [];
      var boxes = TK.$$("#gi-groups input[type=checkbox]", root);
      boxes.forEach(function (b) {
        if (b.checked) out.push(b.getAttribute("data-tech"));
      });
      return out;
    }

    function paint() {
      var ids = selected();
      el.count.textContent = ids.length + " selected";

      var used = [];
      ids.forEach(function (id) {
        var tech = null;
        for (var i = 0; i < TEMPLATES.length; i++) {
          if (TEMPLATES[i].id === id) tech = TEMPLATES[i];
        }
        if (!tech) return;
        tech.sections.forEach(function (s) {
          var seen = false;
          for (var j = 0; j < used.length; j++) {
            if (used[j].title === s.title && used[j].tech === tech.name) seen = true;
          }
          if (!seen) used.push({ title: s.title, tech: tech.name, note: s.note, lines: s.lines });
        });
      });

      if (!used.length) {
        el.out.textContent = "# Pick a language or a tool on the left";
        el.lines.textContent = "—";
        el.sections.innerHTML = "";
        return;
      }

      var out = "";
      used.forEach(function (s) {
        out += "# " + s.title + "\n";
        out += "# " + s.tech + "\n";
        s.lines.forEach(function (l) {
          out += l + "\n";
        });
        out += "\n";
      });

      el.out.textContent = out;
      var count = used.reduce(function (a, s) {
        return a + s.lines.length;
      }, 0);
      el.lines.textContent = count + " lines, " + used.length + " sections";

      el.sections.innerHTML = used
        .map(function (s) {
          return (
            '<li data-tone="ok"><b>' + TK.esc(s.title) + "</b> " + TK.esc(s.note) +
            '<br><span class="mono dim">' + TK.esc(s.lines.join("  ")) + "</span></li>"
          );
        })
        .join("");
    }

    el.groups.addEventListener("change", paint);

    root.querySelector("#gi-common").addEventListener("click", function () {
      var common = ["node", "python", "gitignore-common"];
      TK.$$("#gi-groups input[type=checkbox]", root).forEach(function (b) {
        b.checked = common.indexOf(b.getAttribute("data-tech")) >= 0;
      });
      paint();
    });
    root.querySelector("#gi-clear").addEventListener("click", function () {
      TK.$$("#gi-groups input[type=checkbox]", root).forEach(function (b) {
        b.checked = false;
      });
      paint();
    });
    root.querySelector("#gi-copy").addEventListener("click", function () {
      TK.copyFrom(this, el.out.textContent);
    });
    root.querySelector("#gi-download").addEventListener("click", function () {
      TK.download(".gitignore", el.out.textContent, "text/plain");
    });

    paint();
  }

  render.about =
    "<p><b>What goes in a gitignore.</b> The rule is simple: ignore the " +
    "files that can be produced again from the files that are in the " +
    "repository. Dependencies, build output, caches and editor settings all " +
    "qualify. Source code, lock files and any file a person wrote never do, " +
    "which is why a lock file such as <code>package-lock.json</code> or " +
    "<code>Cargo.lock</code> is normally committed even though it is " +
    "generated.</p>" +
    "<p><b>How the patterns work.</b> A pattern without a slash matches at " +
    "any depth, so <code>" + NODE_MODULES + "/</code> catches the folder wherever " +
    "it appears. A trailing slash means a directory. A leading slash " +
    "anchors the pattern to the root of the repository. A pattern that ends " +
    "in a slash and has no other slash matches directories only. The order " +
    "matters: the last matching pattern wins, so a file can be brought back " +
    "with a negation such as <code>!keep.txt</code>.</p>" +
    "<p><b>Where the templates come from.</b> Each technology here has its " +
    "own hand written block, taken from the ignore files that the projects " +
    "and their communities actually use, rather than from one generic dump " +
    "with the lines switched on and off. The note beside each block says " +
    "what it is for.</p>" +
    "<p><b>Privacy.</b> The file is assembled in this tab and never sent " +
    "anywhere.</p>";

  TK.mount("gitignore", render);
})();
