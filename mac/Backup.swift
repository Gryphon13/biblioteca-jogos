// Autoriza só o diretório de cópias. Não lê chaves nem se conecta à rede.
import AppKit
import Foundation

let fm = FileManager.default
let home = fm.homeDirectoryForCurrentUser
let target = home.appendingPathComponent("Library/Mobile Documents/com~apple~CloudDocs/Universo Gryphon/Backups")
let root = home.appendingPathComponent("Library/Application Support/Universo Gryphon")
let bookmark = root.appendingPathComponent("backup.bookmark")
umask(0o077)
func check(_ url: URL) throws {
    guard url.standardizedFileURL.path == target.standardizedFileURL.path,
          url.resolvingSymlinksInPath().path == target.standardizedFileURL.path,
          try url.resourceValues(forKeys:[.isDirectoryKey]).isDirectory == true
    else { throw CocoaError(.fileWriteNoPermission) }
}
// Não há como identificar o autor dos antigos .UUID.part. Só remover
// temporários com a nossa marca, muito depois do prazo de cópia (120 s).
func cleanParts(in folder: URL) {
    let pattern = #"^\.BackupGrifo-[A-F0-9]{8}(?:-[A-F0-9]{4}){3}-[A-F0-9]{12}\.part\z"#
    guard let names = try? fm.contentsOfDirectory(atPath:folder.path) else { return }
    for name in names where name.range(of:pattern,options:.regularExpression) != nil {
        let path = folder.appendingPathComponent(name).path
        var info = stat()
        guard lstat(path,&info) == 0, info.st_mode & S_IFMT == S_IFREG,
              info.st_uid == getuid(), info.st_nlink == 1,
              time(nil) - info.st_mtimespec.tv_sec > 86400 else { continue }
        _ = unlink(path)
    }
}
do {
    if CommandLine.arguments.count == 1 {
        let app = NSApplication.shared
        app.setActivationPolicy(.accessory)
        app.activate(ignoringOtherApps:true)
        let panel = NSOpenPanel()
        panel.message = "Escolha somente Universo Gryphon → Backups no iCloud Drive para guardar os ZIPs do acervo."
        panel.directoryURL = target
        panel.canChooseDirectories = true
        panel.canChooseFiles = false
        panel.allowsMultipleSelection = false
        panel.canCreateDirectories = false
        panel.prompt = "Autorizar Backups"
        guard panel.runModal() == .OK, let folder = panel.url else { exit(1) }
        try check(folder)
        let data = try folder.bookmarkData(options:[],includingResourceValuesForKeys:nil,relativeTo:nil)
        try data.write(to:bookmark,options:.atomic)
    } else {
        guard CommandLine.arguments.count == 3, CommandLine.arguments[1] == "--copiar" else {exit(2)}
        let name = CommandLine.arguments[2]
        guard name.range(of:#"^Universo Gryphon [0-9 -]+[0-9h -]*\.zip$"#,options:.regularExpression) != nil else {exit(3)}
        var stale = false
        let folder = try URL(resolvingBookmarkData:Data(contentsOf:bookmark),options:[.withoutUI],relativeTo:nil,bookmarkDataIsStale:&stale)
        let scoped = folder.startAccessingSecurityScopedResource()
        defer {if scoped {folder.stopAccessingSecurityScopedResource()}}
        try check(folder)
        if stale {
            let updated = try folder.bookmarkData(options:[],includingResourceValuesForKeys:nil,relativeTo:nil)
            try updated.write(to:bookmark,options:.atomic)
        }
        let dest = folder.appendingPathComponent(name)
        let zip = FileHandle.standardInput.readDataToEndOfFile()
        guard zip.starts(with:[80,75,3,4]) else {exit(4)}
        cleanParts(in:folder)
        if !fm.fileExists(atPath:dest.path) {
            let tmp = folder.appendingPathComponent(".BackupGrifo-"+UUID().uuidString+".part")
            let fd = open(tmp.path,O_WRONLY | O_CREAT | O_EXCL,0o600)
            guard fd >= 0 else { throw CocoaError(.fileWriteUnknown) }
            defer { _ = unlink(tmp.path) }
            let handle = FileHandle(fileDescriptor:fd,closeOnDealloc:true)
            try handle.write(contentsOf:zip)
            try handle.close()
            try fm.moveItem(at:tmp,to:dest)
        }
        guard try dest.resourceValues(forKeys:[.isRegularFileKey,.isSymbolicLinkKey]).isRegularFile == true,
              dest.resolvingSymlinksInPath().path == dest.path, try Data(contentsOf:dest)==zip else {exit(5)}
    }
} catch {
    fputs("Confira a autorização da pasta Backups.\n",stderr)
    exit(6)
}
