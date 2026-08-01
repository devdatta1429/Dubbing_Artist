import os
import sys
import subprocess
import time
import socket
import webbrowser
from pathlib import Path

def is_port_in_use(port: int) -> bool:
    """Checks if a local TCP port is already occupied."""
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        return s.connect_ex(('localhost', port)) == 0

def main():
    root_dir = Path(__file__).resolve().parent
    node_app_dir = root_dir / "app" / "node_app"
    server_script = node_app_dir / "server.js"

    print("==================================================")
    print("      NATURALDUB-AI CINEMATIC STUDIO RUNNER       ")
    print("==================================================")
    sys.stdout.flush()

    # 1. Port occupancy check
    port = 3000
    if is_port_in_use(port):
        print(f"ERROR: TCP Port {port} is already in use by another process.", file=sys.stderr)
        print("Please stop any other running servers and try again.", file=sys.stderr)
        sys.exit(1)

    # 2. Locate Node.js executable
    local_node_path = root_dir / "node_dist" / "node-v20.12.2-win-x64" / "node.exe"
    
    if local_node_path.exists():
        node_exec = str(local_node_path)
        print(f"Using local Node.js engine: {node_exec}")
    else:
        node_exec = "node"
        print("Local Node.js engine not found, falling back to global 'node' path.")

    # 3. Launch Express Server Subprocess
    print(f"Launching Express server inside: {node_app_dir}")
    sys.stdout.flush()
    try:
        # Start server process with stdout/stderr piped
        # Use stdout=sys.stdout and stderr=sys.stderr so users can see active console logs!
        server_process = subprocess.Popen(
            [node_exec, str(server_script)],
            cwd=str(node_app_dir),
            stdout=sys.stdout,
            stderr=sys.stderr
        )
    except Exception as e:
        print(f"ERROR: Failed to start Node.js server subprocess: {str(e)}", file=sys.stderr)
        sys.exit(1)

    # 4. Wait for server startup and open browser
    time.sleep(1.5) # Allow Express server to initialize
    url = f"http://localhost:{port}"
    print(f"Opening browser at: {url}")
    webbrowser.open(url)

    print("\nStudio active. Press Ctrl+C to terminate the server.\n")
    sys.stdout.flush()

    # 5. Maintain execution and capture shutdowns
    try:
        while True:
            # Check if subprocess died unexpectedly
            exit_code = server_process.poll()
            if exit_code is not None:
                print(f"\nServer exited unexpectedly with code {exit_code}.", file=sys.stderr)
                sys.exit(exit_code)
            time.sleep(1.0)
    except KeyboardInterrupt:
        print("\nStopping NaturalDub-AI Studio...")
        server_process.terminate()
        try:
            server_process.wait(timeout=3)
            print("Server stopped cleanly.")
        except subprocess.TimeoutExpired:
            server_process.kill()
            print("Server process force-killed.")
        sys.exit(0)

if __name__ == "__main__":
    main()
