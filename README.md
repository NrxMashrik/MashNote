# MashNote

**A digital workspace for writing, organizing, and creating.**

MashNote is an evolving document editor and digital whiteboard project focused on building a flexible, intuitive workspace for writing and visual thinking.

Our vision is to bring document editing and digital ink capabilities together in one unified environment, supported by a reliable and maintainable software architecture.

> Built with curiosity, engineering discipline, and a vision for better digital productivity.

## Project Status

**Current Stage:** Active Development · Alpha

MashNote is actively evolving through frontend development, backend engineering, and the development of its own Rust-based Ink Engine.

The project is being developed incrementally, with a strong focus on architectural quality, functionality, and long-term maintainability.

## Core Technologies

| Technology | Purpose |
|---|---|
| HTML5 | Application structure |
| CSS3 | Interface design and styling |
| JavaScript | Frontend interaction |
| Vite | Frontend development and build |
| Python | Backend development |
| FastAPI | Backend API |
| SQLite | Document data storage |
| Rust | Ink Engine development |
| WebAssembly | Planned browser integration |
| TypeScript | Planned frontend integration layer |

## Current Development

- [x] Document creation and management
- [x] Document editing interface
- [x] Multi-document workspace
- [x] Automatic document saving
- [x] Python backend integration
- [x] SQLite-based document storage
- [x] Digital whiteboard interface foundation
- [x] Rust Ink Core primitive foundation
- [x] Document model and coordinate validation
- [x] Backend and Rust automated testing foundations

Some capabilities, particularly advanced digital ink processing, persistent ink storage, and browser-based Rust integration, remain under development.

## Ink Engine Development

MashNote is developing its own digital ink processing foundation using Rust.

The Ink Engine is designed to provide a dedicated and reliable foundation for digital handwriting, drawing, and stylus-based interaction.

### Implemented Foundation

- [x] Rust Ink Core workspace
- [x] Ink error foundation (`InkError`)
- [x] Ink configuration foundation (`InkConfig`)
- [x] Ink point and tilt validation foundation
- [x] Document identity using `DocumentId`
- [x] Immutable document model
- [x] Document coordinate bounds validation
- [x] Automated Rust tests

### Upcoming Development

- [ ] Complete primitive validation review
- [ ] Ink stroke construction and validation
- [ ] Stroke timestamp ordering
- [ ] Ink document integration
- [ ] TypeScript integration layer
- [ ] Rust/WASM browser integration
- [ ] Persistent ink storage
- [ ] Advanced stylus and drawing capabilities

The long-term objective is to keep ink processing and validation authoritative within Rust rather than duplicating ink business logic in Python.

## Architecture Vision

MashNote follows a modular architecture strategy.

The planned responsibilities are:

- **Frontend:** User interface, document workspace, and user interaction.
- **TypeScript Integration Layer:** Frontend orchestration and backend communication.
- **Rust Ink Core:** Authoritative ink processing and validation.
- **Python Backend:** Document management, API operations, and persistence.
- **SQLite:** Document and ink data storage.

The architecture is being implemented in stages. Not all planned integration components are currently available.

## Testing and Verification

MashNote uses automated testing to validate its engineering foundations.

**Latest verified development checkpoint:**

| Component | Result |
|---|---:|
| Rust tests | 26 passed |
| Python tests | 22 passed |
| Combined tests | 48/48 passed |
| Vite production build | Successful |
| Production build time | 1.38 seconds |

These results represent a verified development checkpoint, not a claim that every planned feature is complete.

## Roadmap

### Completed

- [x] Frontend and document workspace foundation
- [x] Python backend testing foundation
- [x] Rust Ink Core primitive and document foundation

### Upcoming

- [ ] Save File System architecture upgrade
- [ ] Improved file management and export workflows
- [ ] Complete Ink Core primitive review
- [ ] Ink stroke construction and validation
- [ ] TypeScript integration layer
- [ ] Rust/WASM Ink Core integration
- [ ] Persistent digital ink storage
- [ ] Advanced digital whiteboard capabilities
- [ ] Performance, security, and usability improvements

## Engineering Principles

MashNote is built around the following principles:

- Preserve existing functionality.
- Prioritize maintainable architecture.
- Validate before expanding.
- Keep software responsibilities clearly separated.
- Avoid unnecessary duplication of business logic.
- Build through incremental engineering and testing.

## Contributing

MashNote is currently under active development.

Constructive feedback, suggestions, and technical discussions are welcome.

Please open an issue before proposing significant architectural changes.

## License

License information will be added once the project's licensing decision has been finalized.

---

## About the Creator

**Mashrikul Islam**

Founder and Developer of MashNote.

GitHub: [@NrxMashrik](https://github.com/NrxMashrik)

*Building something meaningful, one milestone at a time.*

