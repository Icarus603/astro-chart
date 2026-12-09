fn main() {
    let files = [
        "swecl.c", "swedate.c", "swehel.c", "swehouse.c", "swejpl.c", "swemmoon.c", "swemplan.c",
        "sweph.c", "swephlib.c",
    ];
    let mut build = cc::Build::new();
    for f in files {
        build.file(format!("vendor/swisseph/{f}"));
        println!("cargo:rerun-if-changed=vendor/swisseph/{f}");
    }
    build
        .include("vendor/swisseph")
        .warnings(false)
        .flag_if_supported("-w")
        .opt_level(2)
        .compile("swisseph");
    tauri_build::build()
}
