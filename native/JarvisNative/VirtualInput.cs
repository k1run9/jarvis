using System;
using System.Threading;
using static JarvisNative.Win32;

namespace JarvisNative
{
    /// <summary>
    /// Mouse actions without the system cursor: clicks, drags and wheel messages go straight to the
    /// window under the point (screen -> client coordinates). The user's own pointer never moves.
    /// </summary>
    internal static class VirtualInput
    {
        const uint WM_MOUSEMOVE = 0x0200;
        const uint WM_LBUTTONDOWN = 0x0201, WM_LBUTTONUP = 0x0202;
        const uint WM_RBUTTONDOWN = 0x0204, WM_RBUTTONUP = 0x0205;
        const uint WM_MBUTTONDOWN = 0x0207, WM_MBUTTONUP = 0x0208;
        const uint WM_MOUSEWHEEL = 0x020A, WM_MOUSEHWHEEL = 0x020E;

        const int MK_LBUTTON = 0x0001, MK_RBUTTON = 0x0002, MK_MBUTTON = 0x0010;

        static IntPtr LastH;
        static POINT LastPt;

        static IntPtr L(int x, int y) => (IntPtr)((y << 16) | (x & 0xFFFF));

        static IntPtr At(int x, int y, out POINT client)
        {
            var p = new POINT { X = x, Y = y };
            var h = WindowFromPoint(p);
            if (h == IntPtr.Zero) throw new Exception($"no window at {x},{y}");
            client = p;
            ScreenToClient(h, ref client);
            return h;
        }

        /// <summary>Bring the window under the point to the front (a real click would do the same), without touching the mouse.</summary>
        static void Wake(IntPtr h)
        {
            try
            {
                var root = GetAncestor(h, 2);
                if (root != IntPtr.Zero && root != GetForegroundWindow()) Windows.Activate(root);
            }
            catch { }
        }

        static void Send(IntPtr h, uint msg, IntPtr w, IntPtr l)
        {
            IntPtr res;
            SendMessageTimeout(h, msg, w, l, 0x2 /* SMTO_ABORTIFHUNG */, 4000, out res);
        }

        static void Buttons(string button, out uint down, out uint up, out int mk)
        {
            switch ((button ?? "left").ToLowerInvariant())
            {
                case "right": case "r": down = WM_RBUTTONDOWN; up = WM_RBUTTONUP; mk = MK_RBUTTON; return;
                case "middle": case "m": down = WM_MBUTTONDOWN; up = WM_MBUTTONUP; mk = MK_MBUTTON; return;
                default: down = WM_LBUTTONDOWN; up = WM_LBUTTONUP; mk = MK_LBUTTON; return;
            }
        }

        public static string Move(int x, int y)
        {
            POINT c;
            var h = At(x, y, out c);
            Send(h, WM_MOUSEMOVE, IntPtr.Zero, L(c.X, c.Y));
            return $"hover {x},{y} (cursor untouched)";
        }

        public static string Click(int x, int y, string button = "left", int count = 1)
        {
            POINT c;
            var h = At(x, y, out c);
            Wake(h);
            uint down, up; int mk;
            Buttons(button, out down, out up, out mk);
            Send(h, WM_MOUSEMOVE, IntPtr.Zero, L(c.X, c.Y));
            Thread.Sleep(15);
            for (int i = 0; i < Math.Max(1, count); i++)
            {
                Send(h, down, (IntPtr)mk, L(c.X, c.Y));
                Thread.Sleep(25);
                Send(h, up, IntPtr.Zero, L(c.X, c.Y));
                if (i + 1 < Math.Max(1, count)) Thread.Sleep(70);
            }
            return $"clicked {x},{y} on {ClassName(h)} (no cursor movement)";
        }

        public static string Drag(int x1, int y1, int x2, int y2, string button = "left")
        {
            POINT c;
            var h = At(x1, y1, out c);
            Wake(h);
            uint down, up; int mk;
            Buttons(button, out down, out up, out mk);
            Send(h, WM_MOUSEMOVE, IntPtr.Zero, L(c.X, c.Y));
            Thread.Sleep(20);
            Send(h, down, (IntPtr)mk, L(c.X, c.Y));
            Thread.Sleep(40);
            int steps = 14;
            for (int i = 1; i <= steps; i++)
            {
                var cp = new POINT { X = x1 + (x2 - x1) * i / steps, Y = y1 + (y2 - y1) * i / steps };
                ScreenToClient(h, ref cp);
                Send(h, WM_MOUSEMOVE, (IntPtr)mk, L(cp.X, cp.Y));
                Thread.Sleep(18);
            }
            var end = new POINT { X = x2, Y = y2 };
            ScreenToClient(h, ref end);
            Send(h, up, IntPtr.Zero, L(end.X, end.Y));
            return $"dragged {x1},{y1} -> {x2},{y2} (no cursor movement)";
        }

        public static string Wheel(int x, int y, int notchesY, int notchesX)
        {
            POINT c;
            var h = At(x, y, out c);
            for (int i = 0; i < Math.Abs(notchesY); i++)
            {
                Send(h, WM_MOUSEWHEEL, (IntPtr)((-Math.Sign(notchesY) * 120) << 16), L(x, y));
                Thread.Sleep(18);
            }
            for (int i = 0; i < Math.Abs(notchesX); i++)
            {
                Send(h, WM_MOUSEHWHEEL, (IntPtr)((Math.Sign(notchesX) * 120) << 16), L(x, y));
                Thread.Sleep(18);
            }
            return $"wheel at {x},{y} (cursor untouched)";
        }

        public static string Button(string button, bool down, int? x, int? y)
        {
            IntPtr h;
            POINT c;
            if (x.HasValue && y.HasValue)
            {
                h = At(x.Value, y.Value, out c);
                LastH = h; LastPt = c;
                Wake(h);
            }
            else
            {
                h = LastH; c = LastPt;
                if (h == IntPtr.Zero) throw new Exception("mouse button: pass x,y for the press first");
            }
            uint d, u; int mk;
            Buttons(button, out d, out u, out mk);
            Send(h, down ? d : u, down ? (IntPtr)mk : IntPtr.Zero, L(c.X, c.Y));
            return $"{button} {(down ? "down" : "up")} (no cursor movement)";
        }
    }
}
