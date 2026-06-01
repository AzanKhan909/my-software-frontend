import React, { useRef, useState } from 'react';
import { motion, useInView } from 'framer-motion';

const AboutDukesTech = () => {
    const containerRef = useRef(null);
    const isInView = useInView(containerRef, { once: true, amount: 0.1 });
    const [hoveredNode, setHoveredNode] = useState(null);

    // Flat data structure for easy positioning around the tree canopy
    const branches = [
        {
            name: 'Sherwani Studio',
            type: 'Creative Design',
            icon: '🎨',
            color: 'bg-rose-400',
            position: { x: '-35%', y: '15%' },
            delay: 0.2
        },
        {
            name: 'Nexus Accountants',
            type: 'Financial Excellence',
            icon: '📊',
            color: 'bg-teal-400',
            position: { x: '35%', y: '20%' },
            delay: 0.4
        },
        {
            name: 'Dukes Advisors',
            type: 'Strategic Consulting',
            icon: '💼',
            color: 'bg-sky-400',
            position: { x: '0%', y: '-5%' },
            delay: 0.3
        },
        {
            name: 'Dukes Global Ltd',
            type: 'International Trade',
            icon: '🌍',
            color: 'bg-indigo-400',
            position: { x: '25%', y: '-25%' },
            delay: 0.5
        },
        {
            name: 'Artisan Lineage',
            type: 'Luxury Craftsmanship',
            icon: '🎭',
            color: 'bg-amber-400',
            position: { x: '-25%', y: '-20%' },
            delay: 0.6
        },
        {
            name: 'Sabiqoon School',
            type: 'Educational Institute',
            icon: '📚',
            color: 'bg-green-400',
            position: { x: '-45%', y: '-5%' },
            delay: 0.7
        },
        {
            name: 'ISRRC',
            type: 'Scholars Reconciliation',
            icon: '🕊️',
            color: 'bg-purple-400',
            position: { x: '45%', y: '-5%' },
            delay: 0.8
        }
    ];

    const stats = [
        { label: 'Branches', value: '8+', icon: '🍃' },
        { label: 'Global', value: '5+', icon: '🌎' },
        { label: 'Team', value: '200+', icon: '🤝' },
        { label: 'Years', value: '10+', icon: '⭐' }
    ];

    return (
        <div className="min-h-screen bg-gradient-to-b from-sky-100 via-blue-50 to-green-100 py-16 px-4 md:px-8 overflow-hidden relative font-sans">
            
            {/* Animated Clouds Background */}
            <motion.div 
                animate={{ x: ['-10%', '100%'] }} 
                transition={{ duration: 40, repeat: Infinity, ease: "linear" }}
                className="absolute top-20 left-0 text-6xl opacity-40 select-none pointer-events-none"
            >☁️</motion.div>
            <motion.div 
                animate={{ x: ['100%', '-10%'] }} 
                transition={{ duration: 50, repeat: Infinity, ease: "linear" }}
                className="absolute top-40 right-0 text-8xl opacity-30 select-none pointer-events-none"
            >☁️</motion.div>

            <div className="max-w-6xl mx-auto relative z-10" ref={containerRef}>
                
                {/* Playful Header */}
                <motion.div 
                    initial={{ opacity: 0, y: -40, scale: 0.8 }}
                    animate={isInView ? { opacity: 1, y: 0, scale: 1 } : {}}
                    transition={{ type: "spring", bounce: 0.5, duration: 1 }}
                    className="text-center mb-10"
                >
                    <h1 className="text-5xl md:text-7xl font-black text-slate-800 mb-4 tracking-tight drop-shadow-sm">
                        Our Growing <span className="text-transparent bg-clip-text bg-gradient-to-r from-green-500 to-emerald-400">Family Tree</span>
                    </h1>
                    <p className="text-slate-600 text-lg md:text-xl max-w-2xl mx-auto font-medium bg-white/50 inline-block px-6 py-2 rounded-full border-2 border-white shadow-sm backdrop-blur-sm">
                        Planting seeds of innovation across the globe 🌱
                    </p>
                </motion.div>

                {/* The Tree Canvas */}
                <div className="relative w-full h-[600px] md:h-[700px] flex items-center justify-center mt-10">
                    
                    {/* SVG Tree Trunk & Branches */}
                    <div className="absolute inset-0 flex justify-center items-end pb-20 pointer-events-none">
                        <svg viewBox="0 0 400 500" className="w-full h-full max-w-md drop-shadow-2xl z-0 overflow-visible">
                            <motion.path
                                d="M 200 500 C 200 400, 150 300, 100 200 M 200 500 C 200 400, 200 250, 200 100 M 200 500 C 200 400, 250 300, 300 200 M 150 300 C 120 250, 80 220, 50 180 M 250 300 C 280 250, 320 220, 350 180"
                                stroke="#8B5A2B"
                                strokeWidth="24"
                                strokeLinecap="round"
                                fill="none"
                                initial={{ pathLength: 0 }}
                                animate={isInView ? { pathLength: 1 } : {}}
                                transition={{ duration: 2, ease: "easeOut" }}
                            />
                            {/* Roots */}
                            <motion.path
                                d="M 200 500 C 180 520, 140 530, 100 520 M 200 500 C 220 520, 260 530, 300 520"
                                stroke="#8B5A2B"
                                strokeWidth="16"
                                strokeLinecap="round"
                                fill="none"
                                initial={{ pathLength: 0 }}
                                animate={isInView ? { pathLength: 1 } : {}}
                                transition={{ duration: 1, delay: 1 }}
                            />
                        </svg>
                    </div>

                    {/* Animated Canopy Background (Green Blobs) */}
                    <div className="absolute inset-0 flex justify-center items-center pointer-events-none -mt-20 z-0">
                        <motion.div 
                            initial={{ scale: 0 }} animate={isInView ? { scale: 1 } : {}} transition={{ duration: 1.5, type: "spring" }}
                            className="absolute w-[300px] h-[300px] md:w-[500px] md:h-[500px] bg-emerald-300 rounded-full mix-blend-multiply filter blur-2xl opacity-40"
                        />
                        <motion.div 
                            initial={{ scale: 0 }} animate={isInView ? { scale: 1 } : {}} transition={{ duration: 1.5, delay: 0.2, type: "spring" }}
                            className="absolute w-[250px] h-[250px] md:w-[400px] md:h-[400px] bg-green-400 rounded-full mix-blend-multiply filter blur-2xl opacity-40 translate-x-20 -translate-y-20"
                        />
                    </div>

                    {/* Central Root/Trunk Hub */}
                    <motion.div
                        initial={{ scale: 0, y: 100 }}
                        animate={isInView ? { scale: 1, y: 0 } : {}}
                        transition={{ type: "spring", bounce: 0.6, duration: 1, delay: 1.5 }}
                        className="absolute bottom-10 md:bottom-20 z-20 cursor-pointer"
                        whileHover={{ scale: 1.05 }}
                    >
                        <div className="bg-white border-4 border-slate-800 rounded-3xl p-4 md:p-6 shadow-[8px_8px_0px_0px_rgba(30,41,59,1)] text-center relative">
                            <div className="absolute -top-6 -right-6 text-4xl animate-bounce">👑</div>
                            <h2 className="text-2xl md:text-4xl font-black text-slate-800 tracking-tight">DUKES TECH</h2>
                            <div className="h-1.5 w-full bg-slate-800 rounded-full my-2"></div>
                            <p className="text-slate-500 font-bold text-sm tracking-widest uppercase">The Root</p>
                        </div>
                    </motion.div>

                    {/* Subsidiary Branch Nodes */}
                    {branches.map((branch, index) => (
                        <motion.div
                            key={index}
                            className="absolute z-30"
                            style={{ 
                                left: `calc(50% + ${branch.position.x})`, 
                                top: `calc(40% + ${branch.position.y})`,
                                transform: 'translate(-50%, -50%)'
                            }}
                            initial={{ scale: 0, opacity: 0 }}
                            animate={isInView ? { scale: 1, opacity: 1 } : {}}
                            transition={{ type: "spring", bounce: 0.5, duration: 0.8, delay: branch.delay + 1 }}
                            onMouseEnter={() => setHoveredNode(index)}
                            onMouseLeave={() => setHoveredNode(null)}
                        >
                            <motion.div 
                                animate={{ y: [0, -10, 0] }}
                                transition={{ duration: 3 + index, repeat: Infinity, ease: "easeInOut" }}
                                className="relative cursor-pointer group"
                            >
                                {/* The Card/Leaf */}
                                <div className={`
                                    ${branch.color} border-4 border-white p-3 md:p-4 rounded-2xl md:rounded-3xl 
                                    shadow-xl transition-all duration-300 flex flex-col items-center justify-center
                                    ${hoveredNode === index ? 'scale-110 z-50' : 'scale-100'}
                                `}>
                                    <div className="bg-white w-12 h-12 md:w-16 md:h-16 rounded-full flex items-center justify-center text-2xl md:text-3xl mb-2 shadow-inner border-2 border-white/50">
                                        {branch.icon}
                                    </div>
                                    <h3 className="text-white font-black text-sm md:text-base text-center drop-shadow-md whitespace-nowrap">
                                        {branch.name}
                                    </h3>
                                    
                                    {/* Expandable Info on Hover */}
                                    <motion.div 
                                        initial={{ height: 0, opacity: 0 }}
                                        animate={{ height: hoveredNode === index ? 'auto' : 0, opacity: hoveredNode === index ? 1 : 0 }}
                                        className="overflow-hidden w-full"
                                    >
                                        <p className="text-white/90 text-xs text-center font-bold mt-2 bg-black/10 rounded-lg py-1 px-2">
                                            {branch.type}
                                        </p>
                                    </motion.div>
                                </div>
                            </motion.div>
                        </motion.div>
                    ))}
                </div>

                {/* Cute Stats Board */}
                <motion.div 
                    initial={{ opacity: 0, y: 50 }}
                    animate={isInView ? { opacity: 1, y: 0 } : {}}
                    transition={{ duration: 0.8, delay: 2 }}
                    className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6 mt-10 md:mt-20 max-w-4xl mx-auto"
                >
                    {stats.map((stat, index) => (
                        <motion.div 
                            key={index}
                            whileHover={{ scale: 1.05, rotate: index % 2 === 0 ? 2 : -2 }}
                            className="bg-white border-4 border-slate-800 rounded-3xl p-4 md:p-6 text-center shadow-[6px_6px_0px_0px_rgba(30,41,59,1)] transition-transform cursor-pointer"
                        >
                            <div className="text-3xl md:text-4xl mb-2">{stat.icon}</div>
                            <div className="text-2xl md:text-4xl font-black text-slate-800">{stat.value}</div>
                            <div className="text-sm md:text-base font-bold text-slate-500 uppercase tracking-wide mt-1">{stat.label}</div>
                        </motion.div>
                    ))}
                </motion.div>
                
            </div>
        </div>
    );
};

export default AboutDukesTech;